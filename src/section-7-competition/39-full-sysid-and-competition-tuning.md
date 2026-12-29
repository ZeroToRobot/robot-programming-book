# Chapter 39: Full SysId and Competition Tuning

In Chapter 38, your team built a page that says how a match went. The page has no opinion. It says that the elevator needs 1.34 seconds for a trip, and that the battery sank to some number of volts. Whether that is good is up to you.

This chapter is about changing those numbers, on purpose, without breaking something else.

Most teams tune a robot like this: somebody types a bigger number, looks at the robot, and says "better, I think." After an evening, twelve numbers have changed, and nobody knows which one helped. We will do it slowly, and we will be done sooner. Measure. Change **one** thing. Measure again. Keep it, or put it back.

By the end of this chapter, your team will have:

- a report that puts two logs side by side, before a change and after it,
- a simulated battery that gets weak when you ask too much of it,
- current limits for every motor, with a reason for each number,
- SysId for the elevator and the arm, which stops before it hits anything,
- a way to measure how hard your robot is to turn,
- an elevator and an arm that need about a third less time, in the simulator,
- and 146 green tests, one of which will catch a mistake that this chapter makes on purpose.

On the Java side, you will ask a stream for a **number** (an average, or the highest), and you will meet a box that may hold no number at all. You will also let a record that everybody uses grow, without breaking anybody.

> **What is measured here, and what is not**
>
> Every result in this chapter comes from the **simulator**, where a made-up robot weighs what we typed. Those numbers prove that a method works. They say nothing about your robot. When a number needs a real robot, the book says so, and leaves the space empty. Section 39.10 is where you fill it.

> **What is old here**
>
> You have used SysId twice. Go back if one of these is hazy: kS, kV, and kA (Sections 16.2 and 33.2), the four tests and the SysId app (Sections 33.5 and 33.6), kG and the trapezoid (Sections 35.3 and 35.4), stator and supply current (Section 38.8).

> **How to split this chapter**
>
> Five meetings.
>
> | Meeting | Sections | Where | Ends with |
> |---|---|---|---|
> | 1 | 39.1 to 39.3 | A laptop | A report, a battery that sags, and limits |
> | 2 | 39.4 to 39.6 | A laptop | Gains for the elevator and the arm, from the SysId app |
> | 3 | 39.7 and 39.8 | A laptop | Faster mechanisms, and proof |
> | 4 | 39.9 | A laptop | 146 green tests, and a pull request |
> | 5 | 39.10 | The robot | Your own numbers. Plan a whole day for this one |

---

## 39.1 What Does "Tuned" Mean?

"The elevator is slow." Is it? There are three different complaints in that sentence, and each has a different cure:

| What people say | What it can mean | Where to look |
|---|---|---|
| "It is slow" | The profile asks for a low speed, and the elevator does exactly that | Cruise speed and acceleration |
| "It is late" | The profile is fast, and the elevator cannot follow it | Gains, volts, or a current limit |
| "It gets slower during the match" | The battery sinks, and the volts are not there | Current limits |

A robot is tuned when three things are true. It does what it was **asked** to do. It is asked for as much as it **can** do. And it can still do it at the **end** of the match, with a tired battery.

That gives us an order, and the order matters:

1. **A page to compare.** Without it, everything after this is a feeling.
2. **Limits.** They protect the motors, the carpet, and the battery. They come first, because they also protect the robot from the rest of the day.
3. **Gains.** What does it cost to move, to hold, and to speed up?
4. **Speeds.** Only now do we know how much we may ask for.
5. **The page again.**

And one rule for all of it:

> **One change, one commit, one report**
>
> If you change two things and the robot gets better, you do not know why. If it gets worse, you do not know what to take back. One change at a time feels slow. It is the fast way.

Start the branch:

```bash
git switch main
git pull
git switch -c tuning
```

---

## 39.2 A Page to Compare

The match report counts commands and volts. For tuning, we have other questions, and we have them about every single **move**: How long did it take? How far did the mechanism fall behind its profile? How many amps did it need?

It is all in the log already. Every mechanism writes `AtGoal` as an output. A move starts when `AtGoal` turns false, and it ends when it turns true again. In between, we look at the inputs `ProfileRotations`, `PositionRotations`, and `CurrentAmps`.

### New Java: numbers from a stream

You have asked a stream yes-or-no questions (`anyMatch`, Section 36.4), and you have filtered one into a list. Now we have a list of moves, and we want one **number** out of it:

```java
record Move(double seconds, double lag, double amps) {}

List<Move> moves = List.of(new Move(1.0, 0.01, 12.0), new Move(3.0, 0.02, 20.0));

moves.stream().mapToDouble(move -> move.seconds()).max()       // the slowest move
moves.stream().mapToDouble(Move::seconds).average()            // the same question, shorter, for the average
```

- **`mapToDouble`** turns a stream of things into a stream of numbers. For each move, you say which number you want.
- **`Move::seconds`** is a method reference, as in Chapter 7. It means the same as `move -> move.seconds()`.
- A stream of numbers knows `sum()`, `max()`, `min()`, and `average()`.

There is a catch. What is the average of **no** moves at all? Not 0. That would be a wonderful elevator. There is no answer, and Java makes you say so. `average()` does not give you a `double`. It gives you an **`OptionalDouble`**: a box that has a number in it, or is empty. (You know its cousin, `Optional`, from the mechanisms that have no CANcoder.) You open the box, and you say what you want if it is empty:

```java
OptionalDouble average = moves.stream().mapToDouble(Move::seconds).average();
double seconds = average.orElse(Double.NaN);   // empty: "not a number"
```

One more piece. We want to ask for the average of the seconds, and also for the highest lag, and the highest current. Three methods that differ in one word? Better: one method, and the caller passes in **which number** it means. The type for "something that turns a `Move` into a `double`" is `ToDoubleFunction<Move>`. `Move::seconds` is one of those.

### The report

In `logtools`, `TuningReport.java`:

```java
package frc.robot.logtools;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.OptionalDouble;
import java.util.function.ToDoubleFunction;

/** Did the change help? Every move of every mechanism in one log, or in two logs side by side (Section 39.2). */
public final class TuningReport {
    private static final String AT_GOAL = "/AtGoal";

    /**
     * One move of one mechanism.
     *
     * @param seconds from the moment when it was not at its goal any more, until it was there
     * @param lag the farthest that it was from its motion profile, in rotations of the mechanism
     * @param amps the highest stator current
     */
    record Move(double seconds, double lag, double amps) {}

    private final LogFile log;
    // Where the outputs are. A replayed log has them twice, and then we want the new ones.
    private final String outputs;

    TuningReport(LogFile log) {
        this.log = log;
        outputs = log.namesUnder("ReplayOutputs/").isEmpty() ? "RealOutputs/" : "ReplayOutputs/";
    }

    /** @param args one log, or two: the one before a change, and the one after it */
    public static void main(String[] args) throws IOException {
        List<TuningReport> reports = new ArrayList<>();
        for (String path : args) {
            System.out.println("Log " + (reports.size() + 1) + ": " + path);
            reports.add(new TuningReport(LogFile.read(path)));
        }

        for (String mechanism : reports.get(0).mechanisms()) {
            System.out.println();
            System.out.println(mechanism);
            row("moves", "%10.0f", reports, report -> report.movesOf(mechanism).size());
            row("average time (s)", "%10.3f", reports, report -> report.average(mechanism, Move::seconds));
            row("slowest move (s)", "%10.3f", reports, report -> report.highest(mechanism, Move::seconds));
            row("worst lag (rotations)", "%10.3f", reports, report -> report.highest(mechanism, Move::lag));
            row("highest current (A)", "%10.3f", reports, report -> report.highest(mechanism, Move::amps));
        }
    }

    /** One line: a name, and one number from each report. */
    private static void row(
            String name, String format, List<TuningReport> reports, ToDoubleFunction<TuningReport> number) {
        StringBuilder line = new StringBuilder(String.format("  %-24s", name));
        for (TuningReport report : reports) {
            line.append(String.format(format, number.applyAsDouble(report)));
        }
        System.out.println(line);
    }

    /** Every mechanism that has a goal: the name in front of "/AtGoal". */
    List<String> mechanisms() {
        return log.namesUnder(outputs).stream()
            .filter(name -> name.endsWith(AT_GOAL))
            .map(name -> name.substring(outputs.length(), name.length() - AT_GOAL.length()))
            .toList();
    }

    /** Every finished move of one mechanism, in order. A move that was cut off by "disable" does not count. */
    List<Move> movesOf(String mechanism) {
        List<Move> moves = new ArrayList<>();
        double start = Double.NaN;   // NaN: it is not on its way
        double lag = 0.0;
        double amps = 0.0;
        for (double now : log.history("Timestamp").keySet()) {
            if (!log.isTrueAt("DriverStation/Enabled", now)) {
                start = Double.NaN;
            } else if (!log.isTrueAt(outputs + mechanism + AT_GOAL, now)) {
                if (Double.isNaN(start)) {
                    start = now;
                    lag = 0.0;
                    amps = 0.0;
                }
                double profile = log.numberAt(mechanism + "/ProfileRotations", now);
                double position = log.numberAt(mechanism + "/PositionRotations", now);
                lag = Math.max(lag, Math.abs(profile - position));
                amps = Math.max(amps, Math.abs(log.numberAt(mechanism + "/CurrentAmps", now)));
            } else if (!Double.isNaN(start)) {
                moves.add(new Move(now - start, lag, amps));
                start = Double.NaN;
            }
        }
        return moves;
    }

    /** The average of one number over all moves, or NaN if it never moved. */
    double average(String mechanism, ToDoubleFunction<Move> number) {
        OptionalDouble average = movesOf(mechanism).stream().mapToDouble(number).average();
        return average.orElse(Double.NaN);
    }

    /** The highest of one number over all moves, or NaN if it never moved. */
    double highest(String mechanism, ToDoubleFunction<Move> number) {
        return movesOf(mechanism).stream().mapToDouble(number).max().orElse(Double.NaN);
    }
}
```

- **`main`** takes one log or two. Everything after that is written for a **list** of reports, so side by side costs nothing extra.
- **`mechanisms()`** does not know the words "Elevator" and "Arm." It finds every name that has an `AtGoal`. If you add a climber next week, it is in the report.
- **`movesOf`** walks through the log loop by loop. `start` is `NaN` while the mechanism is standing still. If somebody disables the robot in the middle of a move, that move is thrown away. It did not take long. It was cut off.
- **Current** counts without its sign. Braking heats a motor just as pushing does.

At the end of `build.gradle`, below `matchReport`:

```groovy
// Two logs side by side: ./gradlew tuningReport "-Pbefore=logs/the-old-one.wpilog" (Chapter 39)
task(tuningReport, type: JavaExec) {
    mainClass = "frc.robot.logtools.TuningReport"
    classpath = sourceSets.main.runtimeClasspath
    if (project.hasProperty("before")) {
        args project.property("before")
    }
    args logPath
}
```

Play a practice match, and ask:

```bash
./gradlew practiceMatch
./gradlew tuningReport
```

```text
Arm
  moves                           10
  average time (s)             0.660
  slowest move (s)             0.840
  worst lag (rotations)        0.002
  highest current (A)         14.257

Elevator
  moves                            6
  average time (s)             1.340
  slowest move (s)             1.340
  worst lag (rotations)        0.013
  highest current (A)          8.864
```

(These are the simulator's numbers. Yours should be the same, because the practice match is always the same match.)

Read it with the table from Section 39.1. The lag is tiny. 0.013 rotations of the drum are not even two millimeters. This elevator is not **late**. It does exactly what we ask. We ask for little.

Can we check 1.34 seconds by hand? From 0 to 0.95 meters, Section 35.4's shortcut says 0.95 / 1.0 + 1.0 / 2.0 = 1.45. The report says a little less, because "at the goal" begins one centimeter before the goal, and that last centimeter is the slowest of all. Good. The report can be trusted.

Commit: `Ch39: A report for every move, and two logs side by side`.

---

## 39.3 A Battery That Sags

If the elevator just does what we ask, why not ask for more? Because of the battery. And there our simulator has been lying to us since Chapter 18: its battery always had 12.8 volts, whatever we did.

### What a battery really does

A battery is not a perfect source. It has a resistance of its own, and so do the cables and the main breaker. Together, 0.020 ohms is a common estimate for a good battery. The more current you take, the more volts get lost on the way:

**volts left = resting volts - amps × 0.020**

| The robot takes | Lost | Left of 12.6 V |
|---|---|---|
| 50 A | 1.0 V | 11.6 V |
| 100 A | 2.0 V | 10.6 V |
| 200 A | 4.0 V | 8.6 V |
| 300 A | 6.0 V | 6.6 V |

Below 6.75 volts, a roboRIO 2 turns the motors off to save itself. That is a **brownout** (6.3 volts on a roboRIO 1). For the driver, the robot stutters. And long before that, at 9 volts, your 10-volt elevator move is already in trouble.

An old battery, or a loose cable on the battery's terminal, has a higher resistance. Then every row of the table gets worse. That is why "we changed nothing, and now it browns out" is so often a battery, and not the code. **Before you tune against brownouts, tighten the terminals and test the battery.**

### Two limits, two jobs

Every motor controller can limit both of the currents that you met in Section 38.8.

| | Stator limit | Supply limit |
|---|---|---|
| Limits the current in | the motor's coils | the wire from the battery |
| So it limits | torque, heat, and slipping wheels | the sag of the battery, and tripped breakers |
| It bites when the motor | is slow, or stands still | is fast, and pushes hard |
| Too low, and | the robot is lazy when it starts | the robot is lazy when it is already fast |
| Phoenix 6 default | 120 A, on | 70 A, on, and 40 A after one second |

In Section 28.6, we set only the stator limits. The supply limits stayed at Phoenix's defaults. Four drive motors at 70 amps are 280 amps. Look at the table above again.

CTRE's advice is to choose the stator limit first. If that is not enough for the battery, add the supply limit.

**The stator limit of a drive motor** has a natural size: the current at which the wheels slip. More than that only burns carpet. You can estimate it by hand. Take a robot of 60 kilograms with 4 inch wheels (a radius of 0.0508 meters), 6.12 to 1 gears, and wheels that grip with as much force as they carry:

```text
force per wheel       = 60 × 9.8 / 4               = 147 N
torque at the wheel   = 147 × 0.0508               = 7.47 Nm
torque at the motor   = 7.47 / 6.12                = 1.22 Nm
one amp in a Kraken   = 7.09 Nm / 366 A            = 0.0194 Nm
current when it slips = 1.22 / 0.0194              = 63 A
```

So 60 amps is a sensible first number for a robot like that. (The Mini Swerve, with 15 kilograms and small wheels, would slip at about 9 amps by the same math. No limit that we have used so far could have protected its wheels.) Real carpet decides, and Section 39.10 has a test for it.

**The supply limits** share one budget. How low may the battery sink? If you want 9 volts in the worst moment, with a battery of 12.6:

```text
(12.6 - 9.0) / 0.020 = 180 A for the whole robot
```

Four drive motors at 35 amps are 140. That leaves 40 for everything else that moves at the same moment. Not everything moves at the same moment: nobody lifts the elevator while driving at full speed, because our driver is in slow mode then.

### The limits, in code

One stator number and one supply number always belong together. That is a record. In `util`, `CurrentLimits.java`:

```java
package frc.robot.util;

/**
 * The most current that one motor may use (Section 39.3).
 *
 * @param statorAmps the limit for the motor's coils: how hard it may push, and how hot it may get
 * @param supplyAmps the limit for what the motor controller takes from the battery
 */
public record CurrentLimits(double statorAmps, double supplyAmps) {

    /** A motor with a limit of zero would never move, and nobody would know why. */
    public CurrentLimits {
        if (statorAmps <= 0.0 || supplyAmps <= 0.0) {
            throw new IllegalArgumentException(
                "Limits must be above zero: stator " + statorAmps + " A, supply " + supplyAmps + " A");
        }
    }
}
```

A limit of 0 would be a motor that never moves, without any error. The constructor refuses it, as `MotorGains` refuses negative gains.

`PhoenixUtil` translates it for a Talon FX. Import `com.ctre.phoenix6.configs.CurrentLimitsConfigs`, and add:

```java
    /** Our limits, in Phoenix's words (Section 39.3). */
    public static CurrentLimitsConfigs currentLimits(CurrentLimits limits) {
        return new CurrentLimitsConfigs()
            .withStatorCurrentLimit(limits.statorAmps())
            .withStatorCurrentLimitEnable(true)
            .withSupplyCurrentLimit(limits.supplyAmps())
            .withSupplyCurrentLimitEnable(true)
            // Phoenix has a second, lower supply limit for long pushes. The same number means: we do not use it.
            .withSupplyCurrentLowerLimit(limits.supplyAmps());
    }
```

The last line switches off a surprise. By default, Phoenix lowers the supply limit from 70 to 40 amps after one second. That is a clever idea for a breaker. But a robot that changes its behavior after one second is hard to understand, and we want to understand it first.

Now use it everywhere. In `DriveConstants`, two lines replace `DRIVE_STATOR_LIMIT_AMPS` and `STEER_STATOR_LIMIT_AMPS`:

```java
    // Current limits, stator and supply (Section 39.3).
    public static final CurrentLimits DRIVE_LIMITS = new CurrentLimits(60.0, 35.0);
    public static final CurrentLimits STEER_LIMITS = new CurrentLimits(40.0, 20.0);
```

In `IntakeConstants`, one line replaces `STATOR_LIMIT_AMPS`:

```java
    public static final CurrentLimits LIMITS = new CurrentLimits(40.0, 20.0);
```

In the record `PositionConfig`, `CurrentLimits limits` takes the place of `double statorLimitAmps` (change its `@param` line, too). `ElevatorConstants.CONFIG` then says `new CurrentLimits(60.0, 25.0)` in that place, and `ArmConstants.CONFIG` says `new CurrentLimits(40.0, 20.0)`. All of these files need `import frc.robot.util.CurrentLimits;`.

In the three classes that talk to a Talon FX, one line replaces the two old ones:

| Class | The new line |
|---|---|
| `ModuleIOTalonFX`, drive | `driveConfig.CurrentLimits = PhoenixUtil.currentLimits(DriveConstants.DRIVE_LIMITS);` |
| `ModuleIOTalonFX`, steering | `steerConfig.CurrentLimits = PhoenixUtil.currentLimits(DriveConstants.STEER_LIMITS);` |
| `IntakeIOTalonFX` | `config.CurrentLimits = PhoenixUtil.currentLimits(IntakeConstants.LIMITS);` |
| `PositionIOTalonFX` | `motorConfig.CurrentLimits = PhoenixUtil.currentLimits(config.limits());` |

One test builds a `PositionConfig` by hand. In `PositionMotorTest`, write `new CurrentLimits(20.0, 10.0)` where it said `20.0`, and import it.

### A battery for the simulator

In `util`, `PretendBattery.java`:

```java
package frc.robot.util;

/** Simulator only: a battery that gets weaker while somebody pulls on it (Section 39.3). */
public class PretendBattery {
    /** A fully charged battery at rest reads 12.7 to 13.5 volts (WPILib's battery guide). */
    public static final double FRESH_VOLTS = 12.8;
    // The battery's own resistance, with the cables and the breaker. An estimate for a good one.
    static final double OHMS = 0.020;

    private double restingVolts = FRESH_VOLTS;
    private double volts = FRESH_VOLTS;
    private double watts = 0.0;

    /** Take this much power, until the end of the loop. Negative gives some back: a motor that brakes. */
    public void take(double watts) {
        this.watts += watts;
    }

    /** Everybody has taken their share. Work out how far the battery sinks. */
    public void endLoop() {
        volts = loadedVolts(restingVolts, watts);
        watts = 0.0;
    }

    /** What is left at the battery's terminals while something takes this much power. */
    static double loadedVolts(double restingVolts, double watts) {
        // volts = resting - amps * ohms, and amps = watts / volts. Together: a quadratic equation.
        double underTheRoot = restingVolts * restingVolts - 4.0 * OHMS * watts;
        // Below zero: nobody can get that much out of this battery. Half of the volts is where the most power is.
        return (restingVolts + Math.sqrt(Math.max(0.0, underTheRoot))) / 2.0;
    }

    /** What the battery has right now. */
    public double getVolts() {
        return volts;
    }

    /** Swap the battery: this is what the new one reads at rest. */
    public void setRestingVolts(double volts) {
        restingVolts = volts;
        this.volts = volts;
    }
}
```

Everybody who uses power calls `take`. At the end of the loop, the battery adds it all up and works out how far it sinks. The other motors feel that in the next loop.

Why **watts**, and not amps? Because of the gearbox from Section 38.8. A motor needs a certain power. If the battery sinks, the motor controller takes **more** amps to get the same power, and the battery sinks further. The equation has to find the place where that comes to rest, and `loadedVolts` solves it. The formula is the one for quadratic equations from your math class. You do not need to follow it to use it. A test will check it against the table above.

### What stands between a wish and a motor

A wish for 12 volts meets three hurdles: the battery's volts, the stator limit, and the supply limit. In `util`, `PretendMotor.java`:

```java
package frc.robot.util;

import edu.wpi.first.math.MathUtil;
import edu.wpi.first.math.system.plant.DCMotor;

/**
 * Simulator only: what stands between a wish for volts and a pretend motor (Section 39.3).
 * It keeps the current limits, as a Talon FX does, and it sends the bill to the battery.
 */
public class PretendMotor {
    private final DCMotor motor;
    private final CurrentLimits limits;
    private final PretendBattery battery;

    private double volts = 0.0;
    private double statorAmps = 0.0;
    // The power since the last bill, added up, and how many steps that was.
    private double watts = 0.0;
    private int steps = 0;

    public PretendMotor(DCMotor motor, CurrentLimits limits, PretendBattery battery) {
        this.motor = motor;
        this.limits = limits;
        this.battery = battery;
    }

    /**
     * One small step: how many of the volts that we wish for does the motor get?
     *
     * @param wishedVolts what the control loop asks for
     * @param radiansPerSecond how fast the motor itself turns, before the gears
     * @return the volts that respect both limits and the battery
     */
    public double give(double wishedVolts, double radiansPerSecond) {
        double batteryVolts = battery.getVolts();
        volts = MathUtil.clamp(wishedVolts, -batteryVolts, batteryVolts);

        // A turning motor makes volts of its own, against ours. Only the difference drives current through the coils.
        double ownVolts = radiansPerSecond / motor.KvRadPerSecPerVolt;
        double statorRoom = limits.statorAmps() * motor.rOhms;
        volts = MathUtil.clamp(volts, ownVolts - statorRoom, ownVolts + statorRoom);

        // The supply limit is a limit for the power. Solve volts * (volts - ownVolts) / ohms = the most watts.
        double mostWatts = limits.supplyAmps() * batteryVolts;
        double root = Math.sqrt(ownVolts * ownVolts + 4.0 * motor.rOhms * mostWatts);
        volts = MathUtil.clamp(volts, (ownVolts - root) / 2.0, (ownVolts + root) / 2.0);

        double amps = (volts - ownVolts) / motor.rOhms;
        // Like a Talon FX: positive when the motor pushes, and negative when it brakes.
        statorAmps = amps * Math.signum(volts);
        watts += amps * volts;
        steps++;
        return volts;
    }

    /** Send the bill for all steps since the last one. Call this once per loop. */
    public void payBattery() {
        if (steps > 0) {
            battery.take(watts / steps);
        }
        watts = 0.0;
        steps = 0;
    }

    /** What the motor got in the last step. */
    public double getVolts() {
        return volts;
    }

    /** The current in its coils in the last step. Negative while it brakes. */
    public double getStatorAmps() {
        return statorAmps;
    }
}
```

The important idea is `ownVolts`. A motor that turns is also a generator. It makes volts of its own, against yours. At half of its top speed, that is about 6 volts. Give it 6, and no current flows. Give it 9, and only the difference, 3 volts, pushes current through the coils. That is why a motor takes a huge current when it stands still, and almost none when it runs free. It is also why the two limits bite at different speeds.

If you give it less than its own volts, the current flows **backward**. The motor brakes, and pays a little back to the battery. From now on, our simulated current has a sign for that, as a Talon FX has.

### Connect them

All pretend motors share one battery. In `RobotContainer`, next to `pretendAir`:

```java
    // The simulated battery. All simulated motors share it, as on a robot (Section 39.3).
    private final PretendBattery pretendBattery = new PretendBattery();
```

Hand it to every simulated class: `new RoboRioIOSim(pretendBattery)`, `new ElevatorIOSim(0.0, pretendBattery)`, `new ArmIOSim(Goal.STOW.armAngle(), pretendBattery)`, `new IntakeIOSim(pretendGame, pretendBattery)`, `new PneumaticsIOSim(pretendAir, pretendBattery)`, and `new ModuleIOSim(pretendBattery)`. That last one is in the method `moduleIO`, which was `static`. A static method cannot see the robot's battery, so take the word `static` away.

Each of these classes gets a second constructor, and keeps the old one, so that the tests of the last chapters do not have to change. `RoboRioIOSim` is where the loop ends, because it is the one that reads the battery:

```java
package frc.robot.subsystems.roborio;

import edu.wpi.first.wpilibj.RobotController.RadioLEDState;
import edu.wpi.first.wpilibj.simulation.RoboRioSim;
import frc.robot.util.PretendBattery;

/** A pretend roboRIO, with a pretend battery, for the simulator and for tests (Chapter 27). */
public class RoboRioIOSim implements RoboRioIO {
    public static final double FRESH_BATTERY_VOLTS = PretendBattery.FRESH_VOLTS;

    // A roboRIO 2 browns out below this by default; a roboRIO 1, below 6.3 (Section 27.8).
    public static final double BROWNOUT_VOLTS = 6.75;

    private final PretendBattery battery;

    /** With a battery that nobody else uses. For tests. */
    public RoboRioIOSim() {
        this(new PretendBattery());
    }

    /** @param battery the battery that the motors use, too (Section 39.3) */
    public RoboRioIOSim(PretendBattery battery) {
        this.battery = battery;
    }

    @Override
    public void updateInputs(RoboRioIOInputs inputs) {
        battery.endLoop();
        inputs.batteryVolts = battery.getVolts();
        inputs.brownedOut = inputs.batteryVolts < BROWNOUT_VOLTS;
    }

    @Override
    public void setRadioLed(RadioLEDState state) {
        RoboRioSim.setRadioLEDState(state);   // WPILib's simulator keeps a pretend RADIO light
    }

    /** Make the pretend battery read this many volts at rest. */
    public void setBatteryVolts(double volts) {
        battery.setRestingVolts(volts);
    }
}
```

`PositionIOSim` had a clamp at 12 volts and an abstract method `currentAmps()`. Both are gone, because `PretendMotor` does their work. Its new field is `private final PretendMotor motor;`, and these are the parts that change:

```java
    protected PositionIOSim(PositionConfig config, double frictionVolts, DCMotor motor, PretendBattery battery) {
        this.config = config;
        this.frictionVolts = frictionVolts;
        this.motor = new PretendMotor(motor, config.limits(), battery);
        loop = new ProfiledPIDController(
            config.gains().kP(), 0.0, config.gains().kD(),
            new TrapezoidProfile.Constraints(config.motion().cruiseSpeed(), config.motion().acceleration()),
            STEP_SECONDS);
    }
```

```java
    @Override
    public final void updateInputs(PositionIOInputs inputs) {
        for (int i = 0; i < STEPS_PER_LOOP; i++) {
            double wishedVolts = holdsGoal ? loopVolts() : volts;
            double motorSpeed = Units.rotationsToRadians(trueRotationsPerSecond()) * config.gearRatio();
            step(afterFriction(motor.give(wishedVolts, motorSpeed)), STEP_SECONDS);
        }
        motor.payBattery();

        inputs.motorConnected = true;
        inputs.encoderConnected = true;
        inputs.positionRotations = measuredRotations();
        inputs.velocityRotationsPerSecond = trueRotationsPerSecond();
        inputs.profileRotations = holdsGoal ? loop.getSetpoint().position : measuredRotations();
        inputs.appliedVolts = motor.getVolts();
        inputs.currentAmps = motor.getStatorAmps();
        inputs.temperatureCelsius = ROOM_TEMPERATURE_CELSIUS;
    }
```

```java
    @Override
    public final void setVolts(double volts) {
        holdsGoal = false;
        this.volts = volts;
    }
```

In `ElevatorIOSim`, delete the method `currentAmps()`, and replace the constructor with two:

```java
    /** With a battery of its own. For tests. */
    public ElevatorIOSim(double startMeters) {
        this(startMeters, new PretendBattery());
    }
```

```java
    /**
     * @param startMeters how high the carriage really is when the robot is switched on
     * @param battery feeds the motor
     */
    public ElevatorIOSim(double startMeters, PretendBattery battery) {
        super(ElevatorConstants.CONFIG, FRICTION_VOLTS, ElevatorConstants.MOTOR, battery);
        sim = new ElevatorSim(
            ElevatorConstants.MOTOR,
            ElevatorConstants.GEAR_RATIO,
            CARRIAGE_KILOGRAMS,
            DRUM_RADIUS_METERS,
            0.0,
            ElevatorConstants.MAX_HEIGHT_METERS,
            true,
            startMeters);
        resetPosition(0.0);   // like the real motor: wherever it wakes up, it calls that zero
    }
```

`ArmIOSim` gets the same treatment, with `super(ArmConstants.CONFIG, FRICTION_VOLTS, ArmConstants.MOTOR, battery);`.

`ModuleIOSim` has two motors, so it has two of the new objects:

```java
    // The current limits, and the way to the battery (Section 39.3).
    private final PretendMotor driveMotor;
    private final PretendMotor steerMotor;
```

```java
    /** With a battery of its own. For tests. */
    public ModuleIOSim() {
        this(new PretendBattery());
    }
```

```java
    /** @param battery feeds both motors */
    public ModuleIOSim(PretendBattery battery) {
        driveMotor = new PretendMotor(DriveConstants.DRIVE_MOTOR, DriveConstants.DRIVE_LIMITS, battery);
        steerMotor = new PretendMotor(DriveConstants.STEER_MOTOR, DriveConstants.STEER_LIMITS, battery);
        steerLoop.enableContinuousInput(-0.5, 0.5);   // half a turn left is half a turn right (Section 29.4)
    }
```

In its `updateInputs`, each small step now asks first what the motors really get:

```java
    @Override
    public void updateInputs(ModuleIOInputs inputs) {
        // Let one loop of pretend time go by, in small steps: decide the volts, let friction take its share, move.
        for (int step = 0; step < STEPS_PER_LOOP; step++) {
            if (driveHoldsSpeed) {
                driveVolts = MathUtil.clamp(
                    DriveConstants.DRIVE_GAINS.feedforwardVolts(driveLoop.getSetpoint())
                        + driveLoop.calculate(wheelMetersPerSecond()),
                    -DriveConstants.NOMINAL_VOLTS, DriveConstants.NOMINAL_VOLTS);
            }
            if (steerHoldsAngle) {
                double feedback = steerLoop.calculate(steerSim.getAngularPositionRotations());
                double friction = DriveConstants.STEER_GAINS.kS() * Math.signum(steerLoop.getError());
                steerVolts = MathUtil.clamp(
                    feedback + friction, -DriveConstants.STEER_MAX_VOLTS, DriveConstants.STEER_MAX_VOLTS);
            }
            // What the limits and the battery leave of our wishes (Section 39.3).
            double driveGets = driveMotor.give(driveVolts, driveSim.getAngularVelocityRadPerSec() * driveSim.getGearing());
            double steerGets = steerMotor.give(steerVolts, steerSim.getAngularVelocityRadPerSec() * steerSim.getGearing());
            driveSim.setInputVoltage(
                afterFriction(driveGets, driveSim.getAngularVelocityRadPerSec(), ROLLING_KS_VOLTS));
            steerSim.setInputVoltage(
                afterFriction(steerGets, steerSim.getAngularVelocityRadPerSec(), STEERING_KS_VOLTS));
            driveSim.update(STEP_SECONDS);
            steerSim.update(STEP_SECONDS);
        }
        driveMotor.payBattery();
        steerMotor.payBattery();

        inputs.driveConnected = true;
        inputs.drivePositionMeters = driveSim.getAngularPositionRotations() * DriveConstants.WHEEL_CIRCUMFERENCE_METERS;
        inputs.driveVelocityMetersPerSecond = wheelMetersPerSecond();
        inputs.driveAppliedVolts = driveMotor.getVolts();
        inputs.driveCurrentAmps = driveMotor.getStatorAmps();
        inputs.driveTemperatureCelsius = ROOM_TEMPERATURE_CELSIUS;

        inputs.steerConnected = true;
        inputs.steerModuleRotations = steerSim.getAngularPositionRotations();
        inputs.steerModuleRotationsPerSecond = Units.radiansToRotations(steerSim.getAngularVelocityRadPerSec());
        inputs.steerAppliedVolts = steerMotor.getVolts();
        inputs.steerCurrentAmps = steerMotor.getStatorAmps();
        inputs.steerTemperatureCelsius = ROOM_TEMPERATURE_CELSIUS;

        // The pretend CANcoder: the module's total turning, wrapped into one turn like the real one (Section 29.4).
        // It is perfectly calibrated: straight ahead is exactly 0, with no offset to measure.
        inputs.encoderConnected = true;
        inputs.encoderAbsoluteRotations = MathUtil.inputModulus(steerSim.getAngularPositionRotations(), -0.5, 0.5);
    }
```

The rollers used to take one big step per loop. With a current limit, that is too rough: the current would jump up and down between two loops. So `IntakeIOSim` also takes twenty small ones:

```java
package frc.robot.subsystems.intake;

import edu.wpi.first.math.system.plant.DCMotor;
import edu.wpi.first.math.system.plant.LinearSystemId;
import edu.wpi.first.math.util.Units;
import edu.wpi.first.wpilibj.simulation.DCMotorSim;
import frc.robot.util.PretendBattery;
import frc.robot.util.PretendMotor;

/** Pretend rollers, in a pretend game (Sections 35.10 and 36.4). */
public class IntakeIOSim implements IntakeIO {
    // Small steps, like the other pretend motors: with a current limit, one big step would be too rough (Section 39.3).
    private static final int STEPS_PER_LOOP = 20;
    private static final double STEP_SECONDS = 0.02 / STEPS_PER_LOOP;
    private static final double ROLLER_INERTIA_KG_METERS_SQUARED = 0.002;
    private static final DCMotor MOTOR = DCMotor.getKrakenX60(1);
    // The rollers must turn this far to pull a piece all the way in, or to push it all the way out.
    private static final double ROTATIONS_PER_PIECE = 5.0;

    private final PretendGame game;
    private final PretendMotor motor;
    private final DCMotorSim rollers = new DCMotorSim(
        LinearSystemId.createDCMotorSystem(MOTOR, ROLLER_INERTIA_KG_METERS_SQUARED, IntakeConstants.GEAR_RATIO), MOTOR);
    private double volts = 0.0;
    // How far a piece has come in: 0 is not at all, and ROTATIONS_PER_PIECE is all the way.
    private double pieceRotations = 0.0;

    /** With a battery of its own. For tests. */
    public IntakeIOSim(PretendGame game) {
        this(game, new PretendBattery());
    }

    /**
     * @param game knows where the pieces are, and keeps the score
     * @param battery feeds the motor
     */
    public IntakeIOSim(PretendGame game, PretendBattery battery) {
        this.game = game;
        motor = new PretendMotor(MOTOR, IntakeConstants.LIMITS, battery);
    }

    @Override
    public void updateInputs(IntakeIOInputs inputs) {
        double before = rollers.getAngularPositionRotations();
        for (int i = 0; i < STEPS_PER_LOOP; i++) {
            rollers.setInputVoltage(
                motor.give(volts, rollers.getAngularVelocityRadPerSec() * IntakeConstants.GEAR_RATIO));
            rollers.update(STEP_SECONDS);
        }
        motor.payBattery();

        double turned = rollers.getAngularPositionRotations() - before;
        // A new piece can come in only where one lies. One that is already in can always move.
        boolean wasIn = isPieceIn();
        // And nothing gets past a closed jaw: the rollers just rub on it (Section 37.7).
        if (game.isJawOpen() && (pieceRotations > 0.0 || game.isPieceInReach())) {
            pieceRotations = Math.max(0.0, Math.min(pieceRotations + turned, ROTATIONS_PER_PIECE));
        }
        if (!wasIn && isPieceIn()) {
            game.pickedUp();
        } else if (wasIn && !isPieceIn()) {
            game.letGo();
        }
        if (game.takeLoadedPiece()) {
            pieceRotations = ROTATIONS_PER_PIECE;   // a person put it there
        }
        game.log();

        inputs.motorConnected = true;
        inputs.rollerRotationsPerSecond = Units.radiansToRotations(rollers.getAngularVelocityRadPerSec());
        inputs.appliedVolts = motor.getVolts();
        inputs.currentAmps = motor.getStatorAmps();
        inputs.beamBroken = isPieceIn();
    }

    private boolean isPieceIn() {
        return pieceRotations >= ROTATIONS_PER_PIECE;
    }

    @Override
    public void setVolts(double volts) {
        this.volts = volts;
    }
}
```

And in `PneumaticsIOSim`, the compressor pays its bill:

```java
package frc.robot.subsystems.pneumatics;

import frc.robot.util.PretendBattery;

/** A pretend hub that watches the pretend air (Section 37.7). */
public class PneumaticsIOSim implements PneumaticsIO {
    private static final double LOOP_SECONDS = 0.02;
    // A guess, for a small compressor.
    private static final double COMPRESSOR_AMPS = 8.0;

    private final PretendAir air;
    private final PretendBattery battery;

    /** With a battery of its own. For tests. */
    public PneumaticsIOSim(PretendAir air) {
        this(air, new PretendBattery());
    }

    public PneumaticsIOSim(PretendAir air, PretendBattery battery) {
        this.air = air;
        this.battery = battery;
    }

    @Override
    public void updateInputs(PneumaticsIOInputs inputs) {
        air.update(LOOP_SECONDS);
        inputs.compressorOn = air.isCompressorOn();
        inputs.compressorAmps = inputs.compressorOn ? COMPRESSOR_AMPS : 0.0;
        battery.take(inputs.compressorAmps * battery.getVolts());
        inputs.tankNotFull = air.isNotFull();
        inputs.tankPsi = air.getTankPsi();
    }
}
```

Still **122 tests**, all green. Commit: `Ch39: A battery that sags, and two limits for every motor`.

### Three robots, one match

Now a real experiment. Play the practice match three times, and read the line `Battery` in the match report each time. For the first match, set all five limits to `new CurrentLimits(5000.0, 5000.0)`, which means "no limit at all." For the second, use only our old stator limits (80 for driving, 60 for the elevator, 40 for the rest) with 5000 as supply. For the third, use the limits from this section.

| In the simulator | Lowest volts | Highest total | Used | Points in autonomous |
|---|---|---|---|---|
| No limits | **6.40 V** | 347 A | 0.64 Ah | 2 |
| Stator limits only | **9.74 V** | 150 A | 0.57 Ah | 2 |
| Stator and supply | **10.77 V** | 100 A | 0.55 Ah | 2 |

(Your volts may differ by a hundredth.) All three robots score the same two points. The first one was below 6.75 volts in 77 loops. On a real robot, the motors would have been off in those moments, and it would not have scored the same. (Our simulator is kind. It counts a brownout, and does not switch anything off.)

That is the good news about current limits. The amps that you cut off were the ones that did almost nothing for you.

> **Can a limit be too low?**
>
> Yes. A drive limit of 5 amps gives you a wonderful battery and a robot that cannot get out of its own way. The tuning report shows it as **lag**: the profile runs away, and the mechanism cannot follow. When you lower a limit, look at both pages.

Put the limits from this section back, and commit.

### The copy that nobody thinks of

There is one more place that knows the drive's limit: PathPlanner (Section 32.4). In the app's settings, change **Drive Current Limit** from 80 to **60**, so that it plans with the robot that we have.

Play the match again, and look at the score in AdvantageScope (`RealOutputs` > `PretendGame` > `Score`). The first point still comes at 3.8 seconds. But the second one came at 10.9 seconds, and now it comes at **11.5**.

(These times count from the start of the autonomous, as in Chapter 36. The log starts 2.2 seconds earlier, so AdvantageScope shows 6.0 for the first point, and 13.2 and 13.8 for the second.)

More than half a second, for one number in a settings window! The real limit in the motors cost nothing at all. So what happened?

PathPlanner thinks like this. At full speed, a motor needs some current just to **keep** that speed. Only what is left up to the limit can speed the robot up. In Chapter 32, we did not measure the top speed. We guessed 85 percent of the free speed, 2.64 meters per second. At that speed and 12 volts, a Kraken takes about 54 amps. With a limit of 80, PathPlanner had 26 amps left for speeding up. With 60, it has 6. So it plans more carefully.

Is that too careful? In our simulator, yes. On a real robot, nobody knows yet, because the 85 percent are a guess. When you have measured your true top speed, type it in, and part of the half second may come back. Until then, we keep the honest 60, and a slower second point.

> **Did you notice?**
>
> We almost did not. When we wrote this chapter, we changed the limit in PathPlanner and the speed of the elevator on the same evening. Then the second point was late, and we blamed the elevator. We had changed two things.

Play once more if you need to, and keep the newest log for later:

```bash
./gradlew practiceMatch
```

Copy the newest file in `logs` to `logs/before-tuning.wpilog`.

---

## 39.4 SysId Against Gravity

Your robot has weighed itself once already. Section 35.9's `MeasureGravity` found kG and kS with one slow movement. Your kV was hand math, from the motor's data sheet. SysId measures all of them at once, and it also tells you how well the numbers fit.

So why did we not do it in Chapter 35? Because of the ceiling.

### A wheel has no end

In Chapter 33, a rolling robot had two meters of floor, and time was the fence: at 4 volts for 1.5 seconds, it cannot get further. A module in the air can turn all day.

An elevator has one meter. At the end of it, there is steel. And SysId's volts are **plain** volts. No profile slows it down, and no goal stops it. If nobody does anything, the carriage hits the top with everything it has.

So a mechanism needs fences, and the program has to watch them:

- Start the upward tests near the bottom, and the downward tests near the top. Then each test has room.
- Stop in time. Not **at** the fence, but before it.
- Afterward, bring the mechanism back to rest, gently, under control.

### How far does it still go?

A carriage that moves at 0.5 meters per second does not stop because you want it to. It needs some way to slow down. How much?

It slows down evenly, so its average speed on the way is half of its speed at the start. And the time that it needs is its speed divided by the braking:

```text
time     = speed / braking
distance = (speed / 2) × time
         = speed × speed / (2 × braking)
```

| Speed | Braking | It still goes |
|---|---|---|
| 0.5 m/s | 2 m/s² | 0.5 × 0.5 / 4 = 0.06 m |
| 1.0 m/s | 2 m/s² | 1.0 × 1.0 / 4 = 0.25 m |
| 2.0 m/s | 2 m/s² | 2.0 × 2.0 / 4 = 1.00 m |

**Twice as fast needs four times the way.** This is the same math as the braking distance of a car. Remember it for the rest of the season: it decides how close to the end of its travel any mechanism may still be moving fast.

### The number that was missing: kA

Our mechanisms have kS, kV, and kG. In the formula of Chapter 16, there was one more: **kA**, the volts for speeding up.

For a wheel, kA was hard to get. For an elevator, it is almost free. Think about what gravity is: a pull that would make every falling thing faster by 9.8 meters per second, every second. It is an **acceleration**. Holding the carriage still against gravity takes exactly as much force as speeding it up by 9.8 m/s² would take, without gravity. We know the volts for that. They are kG.

```text
kA = kG / 9.8

elevator: 0.25 / 9.8 = 0.026 volts for each meter per second, per second
```

The arm is the same idea, with a circle. A weight on a stick of length `r` moves 2π × r meters in one rotation:

```text
kA = kG × 2π × r / 9.8

arm: 0.33 × 6.28 × 0.40 / 9.8 = 0.085 volts for each rotation per second, per second
```

Which `r`? If all the weight sat in one point, it would be the distance to that point. For an even stick, use **two thirds** of its length: 0.60 × 2/3 = 0.40 meters. The outer parts count more, because they move faster. A real arm with a heavy intake at its end is closer to the point.

(Both formulas leave out the motor's own rotor, which also has to be sped up. With high gear ratios that share grows. For a first value, they are good enough.)

kA goes into `MotorGains`. That is a record that the whole robot uses already.

### New Java: growing a record without breaking anybody

If we add a fifth number to `MotorGains`, every `new MotorGains(0.2, 3.85, 2.0, 0.0)` in the project stops compiling: "actual and formal argument lists differ in length." The drivetrain does not even need a kA.

A record can have more than one constructor, like any class. The extra one has to end up in the main one, and `this(...)` does that. You know it from Chapter 23:

```java
package frc.robot.util;

/**
 * One motor's control numbers (Chapter 33). They belong to one unit of movement, called "unit" below:
 * for the drive wheels it is a meter, for the steering it is a rotation.
 *
 * @param kS volts to overcome friction
 * @param kV volts for every unit per second of speed
 * @param kA volts for every unit per second, per second, of speeding up (Section 39.4)
 * @param kP volts for every unit of error (for a speed loop: for every unit per second of error)
 * @param kD volts for every unit per second that the error changes (for a speed loop: per second, per second)
 */
public record MotorGains(double kS, double kV, double kA, double kP, double kD) {

    /** Runs before the fields are set. A gain below zero pushes the wrong way, so refuse it. */
    public MotorGains {
        if (kS < 0.0 || kV < 0.0 || kA < 0.0 || kP < 0.0 || kD < 0.0) {
            throw new IllegalArgumentException(
                "Gains cannot be negative: kS " + kS + ", kV " + kV + ", kA " + kA + ", kP " + kP + ", kD " + kD);
        }
    }

    /** Without a kA, as we have written it since Chapter 33. */
    public MotorGains(double kS, double kV, double kP, double kD) {
        this(kS, kV, 0.0, kP, kD);
    }

    /**
     * The same gains, for a motor controller that counts in rotations.
     *
     * @param unitsPerRotation how many units one rotation is, like the wheel's circumference in meters
     */
    public MotorGains perRotation(double unitsPerRotation) {
        // kS is plain volts. It has no unit of movement in it, so there is nothing to convert.
        return new MotorGains(
            kS, kV * unitsPerRotation, kA * unitsPerRotation, kP * unitsPerRotation, kD * unitsPerRotation);
    }

    /** The volts that should hold this speed: friction, plus kV times the speed (Section 16.2). */
    public double feedforwardVolts(double unitsPerSecond) {
        return kS * Math.signum(unitsPerSecond) + kV * unitsPerSecond;
    }

    /** The same, while the speed is changing by this much every second (Section 39.4). */
    public double feedforwardVolts(double unitsPerSecond, double unitsPerSecondSquared) {
        return feedforwardVolts(unitsPerSecond) + kA * unitsPerSecondSquared;
    }
}
```

- The old way of writing it, with four numbers, still works. It means "with a kA of 0." Nobody else has to change a line.
- There are two methods called `feedforwardVolts` now. Java picks by the number of arguments. That is **overloading**, from Chapter 11.
- When a mechanism slows down, the acceleration is negative, and kA gives **fewer** volts. It would otherwise push into its own brakes.

In the real robot, the Talon FX does the math. In `PositionIOTalonFX`, below `Slot0.kV`:

```java
        motorConfig.Slot0.kA = config.gains().kA();
```

In the simulator, we ask the profile how much faster it got in this step:

```java
    /** What the motor controller works out: feedback, then friction, speed, and speeding up, then gravity (Section 35.3). */
    private double loopVolts() {
        double speedBefore = loop.getSetpoint().velocity;
        double feedback = loop.calculate(measuredRotations());   // also moves the profile on by one step
        double acceleration = (loop.getSetpoint().velocity - speedBefore) / STEP_SECONDS;
        return feedback
            + config.gains().feedforwardVolts(loop.getSetpoint().velocity, acceleration)
            + config.gravity().volts(config.kG(), measuredRotations());
    }
```

Do not type the new gains in yet. First, let us see what SysId says.

Commit: `Ch39: Volts for speeding up`.

---

## 39.5 Four Tests Between Two Fences

In `subsystems/mechanism`, `MechanismSysId.java`. It works for every `PositionMotor`, so the elevator and the arm share it:

```java
package frc.robot.subsystems.mechanism;

import static edu.wpi.first.units.Units.Second;
import static edu.wpi.first.units.Units.Seconds;
import static edu.wpi.first.units.Units.Volts;

import edu.wpi.first.wpilibj2.command.Command;
import edu.wpi.first.wpilibj2.command.Commands;
import edu.wpi.first.wpilibj2.command.Subsystem;
import edu.wpi.first.wpilibj2.command.sysid.SysIdRoutine;
import edu.wpi.first.wpilibj2.command.sysid.SysIdRoutine.Direction;
import org.littletonrobotics.junction.Logger;

/**
 * The four SysId tests for a mechanism that has ends, and that gravity pulls on (Section 39.5).
 * Each one goes to its start, runs the test between two fences, and brings the mechanism back to rest.
 */
public class MechanismSysId {
    // Stand still for this long before a test begins, so that the old movement is not in the new data.
    private static final double SETTLE_SECONDS = 0.5;
    // Nothing here may take longer than this. If it does, something is stuck.
    private static final double TRAVEL_TIMEOUT_SECONDS = 5.0;
    private static final double TEST_TIMEOUT_SECONDS = 8.0;

    /**
     * How to test one mechanism. Places are in rotations of the mechanism.
     *
     * @param rampVoltsPerSecond how quickly the volts climb in the slow tests
     * @param stepVolts the volts of the sudden tests
     * @param low the lower fence, well above the hard stop
     * @param high the upper fence, well below the hard stop
     * @param rest where it lies by itself, without any volts
     */
    public record Plan(double rampVoltsPerSecond, double stepVolts, double low, double high, double rest) {}

    private final PositionMotor motor;
    private final Subsystem owner;
    private final Plan plan;
    private final SysIdRoutine routine;

    public MechanismSysId(PositionMotor motor, Subsystem owner, Plan plan) {
        this.motor = motor;
        this.owner = owner;
        this.plan = plan;
        String name = motor.getConfig().name();
        routine = new SysIdRoutine(
            new SysIdRoutine.Config(
                Volts.of(plan.rampVoltsPerSecond()).per(Second),
                Volts.of(plan.stepVolts()),
                Seconds.of(TEST_TIMEOUT_SECONDS),
                state -> Logger.recordOutput("SysId/" + name + "State", state.toString())),
            new SysIdRoutine.Mechanism(volts -> motor.runVolts(volts.in(Volts)), null, owner, name));
    }

    /** The slow ramp, from one fence toward the other. */
    public Command quasistatic(Direction direction) {
        return fenced(routine.quasistatic(direction), direction);
    }

    /** The sudden step, from one fence toward the other. */
    public Command dynamic(Direction direction) {
        return fenced(routine.dynamic(direction), direction);
    }

    /** Go to the start, wait there, run the test until the fence, and come back down. */
    private Command fenced(Command test, Direction direction) {
        double start = direction == Direction.kForward ? plan.low() : plan.high();
        return travelTo(start)
            .andThen(hold(start).withTimeout(SETTLE_SECONDS))
            // If it never got there, do not test: something is wrong.
            .andThen(test.until(() -> isAtFence(direction)).onlyIf(() -> motor.isNear(start)))
            .andThen(travelTo(plan.rest()))
            .finallyDo(() -> motor.runVolts(0.0));
    }

    private Command travelTo(double rotations) {
        return hold(rotations).until(() -> motor.isNear(rotations)).withTimeout(TRAVEL_TIMEOUT_SECONDS);
    }

    private Command hold(double rotations) {
        return Commands.run(() -> motor.setGoal(rotations), owner);
    }

    /** Is it time to brake? Asked early enough that it stops before the fence, and not behind it (Section 39.4). */
    private boolean isAtFence(Direction direction) {
        double stopping = stoppingDistance(motor.getVelocity(), motor.getConfig().motion().acceleration());
        return direction == Direction.kForward
            ? motor.getPosition() + stopping >= plan.high()
            : motor.getPosition() - stopping <= plan.low();
    }

    /** How far something still moves while it slows down evenly: speed squared, divided by twice the braking. */
    static double stoppingDistance(double speed, double braking) {
        return speed * speed / (2.0 * braking);
    }
}
```

Read `fenced` aloud. "Go to the start. Hold still for half a second. If you are there, run the test until the fence. Go back to rest. And however this ends, zero volts."

- **`onlyIf(() -> motor.isNear(start))`** is asked **after** the trip to the start. If the trip timed out, something is stuck or wrong, and a stuck mechanism is the last thing that you want to give plain volts.
- **`isAtFence`** does not ask "are you there?" but "if I braked now, where would you stop?" That is Section 39.4's formula.
- When the test ends, `travelTo(rest)` takes over. The motor's profile begins at the speed that the mechanism has right now, and slows it down with the braking from its `Motion`. That is why the same number is in the formula.
- **The state** goes to the log as `SysId/ElevatorState` and `SysId/ArmState`, as in Chapter 33. The settling and the trips are not part of a test, so the state says `none` there, and SysId ignores them.

> **Count your fences**
>
> 1. The person at the button. Letting go ends everything.
> 2. The fence in this class.
> 3. The limits inside the Talon FX, from Section 35.7. They sit at the ends of the travel, and they hold for plain volts, too, even if the roboRIO is busy.
> 4. The time limit.
> 5. The hard stop.
>
> Four of them can fail before metal meets metal. On a real robot, you want every one, because fences 2 and 3 believe the encoder. If the encoder is wrong, you are back at number 1.

### The plans

How much voltage, and from where to where? Those are facts about the mechanism. In `ElevatorConstants` (import `MechanismSysId`):

```java
    /** The SysId tests (Section 39.5): between two fences, 15 cm away from each hard stop. */
    public static final MechanismSysId.Plan SYSID_PLAN = new MechanismSysId.Plan(
        0.5,
        4.0,
        0.15 / METERS_PER_ROTATION,
        (MAX_HEIGHT_METERS - 0.15) / METERS_PER_ROTATION,
        0.0);
```

And in `ArmConstants`:

```java
    /** The SysId tests (Section 39.5): between two fences, at least 10 degrees away from each hard stop. */
    public static final MechanismSysId.Plan SYSID_PLAN = new MechanismSysId.Plan(
        0.5,
        2.5,
        Rotation2d.fromDegrees(-15.0).getRotations(),
        Rotation2d.fromDegrees(75.0).getRotations(),
        MIN_ANGLE.getRotations());
```

SysId's own defaults are a ramp of 1 volt per second and a step of 7 volts. 7 volts would move our elevator at almost 0.9 meters per second. That is 70 centimeters in under a second. With 4 volts, it moves at about half a meter per second, and there is time to see it, and to let go.

In `Elevator.java`, add the field, one line in the constructor, and a method. The arm gets the same, with `ArmConstants.SYSID_PLAN` and the word "arm":

```java
    private final MechanismSysId sysId;

    // in the constructor, after motor = ...
        sysId = new MechanismSysId(motor, this, ElevatorConstants.SYSID_PLAN);
```

```java
    /** For Test mode: the four SysId tests. Start them through the Superstructure (Section 39.5). */
    public MechanismSysId sysId() {
        return sysId;
    }
```

### One machine at a time

The elevator may travel only while the arm is tucked. That is the Superstructure's one rule, and SysId does not know it. So the Superstructure gets to start the tests:

```java
    /** Run a SysId test on the elevator, with the arm tucked the whole time (Section 39.5). */
    public Command testElevator(Command test) {
        return arm.run(() -> arm.setGoal(TUCKED)).until(() -> isTucked(arm.getAngle()))
            .andThen(test.deadlineFor(arm.run(() -> arm.setGoal(TUCKED))))
            .onlyIf(this::isReadyToTest);
    }
```

```java
    /** Run a SysId test on the arm, with the elevator at the bottom (Section 39.5). */
    public Command testArm(Command test) {
        return test.deadlineFor(elevator.run(() -> elevator.setGoalMeters(0.0)))
            .onlyIf(this::isReadyToTest);
    }
```

```java
    /** Both SysId tests start with a homed elevator that rests at the bottom. */
    private boolean isReadyToTest() {
        boolean ready = elevator.isHomed() && elevator.isNear(0.0);
        if (!ready) {
            System.out.println("No SysId test: home the elevator in Teleop first, and leave it at the bottom.");
        }
        return ready;
    }
```

`deadlineFor` runs the test and holds the other machine still, for as long as the test takes (Section 35.11). And an elevator that does not know its height must not be tested at all: its fences would be in the wrong place. Homing happens in Teleop, with **Start**. So: home first, then switch to Test.

### The buttons

The operator's D-pad already nudges the mechanisms in Test mode. With a bumper held down, it runs SysId. The left bumper is the elevator, and the right one is the arm. In `RobotContainer`, shorten the import to `edu.wpi.first.wpilibj2.command.sysid.SysIdRoutine.Direction`, import `MechanismSysId`, and replace the four nudge lines:

```java
        // With a bumper already down, the D-pad runs SysId instead: the left one the elevator, the right one the arm (Section 39.5).
        MechanismSysId elevatorSysId = elevator.sysId();
        MechanismSysId armSysId = arm.sysId();
        operator.povUp().and(test).whileTrue(testOrNudge(
            elevatorSysId.quasistatic(Direction.kForward),
            armSysId.quasistatic(Direction.kForward),
            elevator.nudge(ELEVATOR_NUDGE_VOLTS)));
        operator.povDown().and(test).whileTrue(testOrNudge(
            elevatorSysId.quasistatic(Direction.kReverse),
            armSysId.quasistatic(Direction.kReverse),
            elevator.nudge(-ELEVATOR_NUDGE_VOLTS)));
        operator.povRight().and(test).whileTrue(testOrNudge(
            elevatorSysId.dynamic(Direction.kForward),
            armSysId.dynamic(Direction.kForward),
            arm.nudge(ARM_NUDGE_VOLTS)));
        operator.povLeft().and(test).whileTrue(testOrNudge(
            elevatorSysId.dynamic(Direction.kReverse),
            armSysId.dynamic(Direction.kReverse),
            arm.nudge(-ARM_NUDGE_VOLTS)));
```

```java
    /** What does this D-pad direction do? The bumpers are asked once, when it is pressed (Section 39.5). */
    private Command testOrNudge(Command elevatorTest, Command armTest, Command nudge) {
        return Commands.either(
            superstructure.testElevator(elevatorTest),
            Commands.either(superstructure.testArm(armTest), nudge, operator.rightBumper()),
            operator.leftBumper())
            .withName("Test Or Nudge");
    }
```

> **Why not `povUp().and(leftBumper())`?**
>
> Try it on paper. You hold the left bumper and D-pad up, and the elevator is in the middle of its test. Now you let go, and your thumb leaves the bumper a tenth of a second before the D-pad. For that tenth of a second, "D-pad up **without** a bumper" is true, and the nudge starts. The elevator that you wanted to stop goes up instead.
>
> `Commands.either` asks once, at the start. After that, the bumper does not matter, and letting go of the D-pad ends everything. It is the same trick as in Section 33.5.

Add two lines to the table of the operator's controls, in the comment above `configureBindings()`:

```text
     * Test           LB + D-pad     SysId, elevator: up/down slow ramp, right/left sudden step (hold)
     * Test           RB + D-pad     SysId, arm: the same four tests (hold)
```

Still 122 tests. Commit: `Ch39: SysId for mechanisms that have ends`.

---

## 39.6 Run It, and Read It

Run **WPILib: Simulate Robot Code**. The operator's controller belongs in **Joystick[1]**. (No second controller? See the box below.) Connect AdvantageScope, with the Mechanism tab and a line graph of `Elevator` > `PositionRotations`.

> **With a keyboard**
>
> Use the settings from Section 35.12. The D-pad is in the same window, under **POVs**: 0 degrees is up, 90 is right, 180 is down, and 270 is left. The boxes already say 8, 6, 2, and 4, but those are the keys of the **number pad**. The digits above the letters do nothing. If your laptop has no number pad, click the box beside 0 degrees and hold **I** for a moment, then **L** for 90, **K** for 180, and **J** for 270.
>
> Without a controller in Joystick[0], the console fills up with warnings about port 0, and you may miss a message. Then look in AdvantageScope: `RealOutputs` > `Elevator` > `Homed` turns true.

1. Enable **Teleop**. Press the operator's **Start**, and wait for `Elevator homed` in the console.
2. Disable. Choose **Test**, and enable.
3. Hold the **left bumper**. Now hold D-pad **up**. The carriage goes to 0.15 meters, waits, and climbs, faster and faster. Before 0.85 it slows down, and it comes back to the bottom. Keep holding until it rests. That is about 7 seconds. The sudden tests take about 3.
4. Let go. Do the same with D-pad **down**, **right**, and **left**.
5. Now hold the **right bumper**, and do all four again. This time, the arm moves.
6. Disable, and stop the program.

Do each test **once** per log. If one went wrong, start a new log.

> **Try to break it**
>
> While the carriage is climbing, let go. What does it do? It sinks, very slowly: about 2 centimeters per second. The motor is in brake mode, and at 0 volts it resists. You can work it out: (0.25 - 0.10) / 7.7 = 0.019 meters per second. This is a formula and a simulator talking. Try it carefully before you believe it of a real elevator, and never reach under one.
>
> Then start the program again, and go to Test **without** homing. Hold the bumper and the D-pad. Nothing moves, and the console tells you why.

### Into SysId

As in Section 33.6, open the log in AdvantageScope first. Choose **File** > **Export Data...**, with the format **WPILOG** and the timestamps **AdvantageKit Cycles**. This time, fill in the box **Prefixes**, too:

```text
Elevator,Arm,RealOutputs/SysId
```

It exports only the fields that begin with one of these. Our robot logs about 350 fields by now. When we exported all of them, every loop of a six-minute log, it took almost four minutes and 12 gigabytes of memory. With the prefixes, it took 9 seconds.

AdvantageScope suggests the name of the log itself. **Type a new name**, such as `sysid-export`, or you replace your log. Then **WPILib: Start Tool** > **SysId**, and open the exported file.

SysId keeps its window settings in a folder `.SysId` in your project. It does not belong in Git. Add a line `.SysId/` to `.gitignore`.

> **Do not skip the export**
>
> Our log stores only **changes** (Section 38.5). During a sudden step, the volts jump to 4 and stay there. In the raw log, that is one single entry, and SysId needs at least two. We tried it: with the raw log, the SysId app (2026.2.1) simply closed on Linux. On Windows, it stopped with a window that says "Assertion failed!" With "AdvantageKit Cycles," every loop gets an entry.

Drag the entries into the **Data Selector**, starting with the Test State:

| Slot or box | Elevator | Arm |
|---|---|---|
| Test State | `RealOutputs/SysId/ElevatorState` | `RealOutputs/SysId/ArmState` |
| Analysis Type | **Elevator** | **Arm** |
| Velocity | `Elevator/VelocityRotationsPerSecond` | `Arm/VelocityRotationsPerSecond` |
| Position | `Elevator/PositionRotations` | `Arm/PositionRotations` |
| Voltage | `Elevator/AppliedVolts` | `Arm/AppliedVolts` |
| Units | **Meters** | **Rotations** |
| Velocity scaling, Position scaling | **0.14** and **0.14** | 1 and 1 |

The analysis type tells SysId how gravity pulls. For an elevator, it is the same everywhere. For an arm, it follows the cosine. The scaling turns rotations of the drum into meters, so that the answer fits `ElevatorConstants`, where the gains belong to one meter. Then click **Load**.

![The SysId app with the elevator's four tests. The Analyzer shows Ks 0.100, Kv 7.672, Ka 0.0012, and Kg 0.246.](../images/ch39-sysid-elevator.png)

For the arm, click **Ok** first to get the slots back. Then drag in its entries, and choose the type and the units again. The two scaling boxes still say 0.14 from the elevator. **Set both back to 1**, or the arm's gains are wrong.

![The SysId app with the arm's four tests. The Analyzer shows Ks 0.155, Kv 7.08, Ka 0.091, Kg 0.328, and an angle offset of -0.004 rotations.](../images/ch39-sysid-arm.png)

| | Elevator: answer key | SysId | Arm: answer key | SysId |
|---|---|---|---|---|
| Ks | 0.10 | 0.100 | 0.15 | 0.155 |
| Kv | 7.7 | 7.67 | 7.2 | 7.08 |
| Kg | 0.25 | 0.246 | 0.33 | 0.328 |
| Ka | 0.026 | **0.0012** | 0.085 | 0.091 |
| Angle offset to horizontal | | | 0 | -0.004 |

(The answer key is what we built into the simulator, and Section 39.4's hand math for kA. Your last digit may differ a little, because the simulator runs in real time here. On a second computer, the arm gave 0.156 and 0.090 for Ks and Ka.)

Three of the four are right for both machines. Now look at the elevator's **Ka**. It is twenty times too small. Is SysId broken?

No. Look at the plot at the top right, "Dynamic Velocity." There is hardly any data in it. Our pretend carriage is light, and the motor is strong. kA / kV is the time that it needs to get going: 0.026 / 7.7 = **0.003 seconds**. Our log has one entry every 0.020 seconds. By the first entry, the speeding up was over. You cannot photograph a balloon popping with one picture per second.

The arm needs 0.085 / 7.2 = 0.012 seconds. That is still short, but SysId caught a corner of it.

> **A tool always gives you a number**
>
> SysId did not say "I do not know." It said 0.0012, with four digits, in the same font as the good ones. So always have a guess of your own before you look. If the tool and the hand math disagree by twenty times, find out why before you type anything. Here, we trust the hand math. On a real robot with a heavy carriage, the tool may well be the better one.

### Is level really level?

For an arm, SysId gives one more number: **Angle offset to horizontal**. It noticed where gravity pulls the hardest, and that place **is** level. If your CANcoder's zero is somewhere else, you see it here.

Ours says -0.004 rotations, which is 1.4 degrees. In the simulator, the truth is 0, so 1.4 degrees is how wrong the **method** is. On your robot, anything below about 2 degrees means "the zero is fine." If it says 0.05 (18 degrees), go back to Section 35.13, Step 2, with a spirit level.

### Type them in

Only what we learned. Our kS, kV, and kG were right, so they stay. kA is new. In `ElevatorConstants`:

```java
    // Volts to hold it up (Section 35.3), and the gains for one METER of height (Section 33.3).
    // kA is kG divided by gravity, because the same weight is lifted and sped up (Section 39.4).
    public static final double KG_VOLTS = 0.25;
    public static final MotorGains GAINS = new MotorGains(0.1, 7.7, 0.026, 60.0, 0.0);
```

In `ArmConstants`:

```java
    public static final MotorGains GAINS = new MotorGains(0.15, 7.2, 0.085, 100.0, 0.0);
```

What about kP? SysId's Feedback Analysis can suggest one, as in Section 33.6 (with **Measurement Delay** typed in by hand). But look at the lag in the tuning report. The feedforward does nearly all the work, and the feedback has almost nothing left to fix. Leave kP alone until a report tells you that it is needed.

Commit: `Ch39: Gains for the elevator and the arm, from SysId`.

---

## 39.7 How Hard Is It to Turn?

There is an open bill from Chapter 32. PathPlanner wanted your robot's **moment of inertia**, MOI, which says how hard it is to spin. You estimated 0.625, as if the robot were a solid box with its weight spread out evenly. And the text said: "Until Chapter 39 measures it properly."

No robot is an even box. There is a battery on one side, and a heavy frame around the edge. You could put it on a turntable. Or you use the motors.

### The idea

Do SysId twice. Once, the robot **rolls**, and once it **spins** on the spot. Both times, look at **kA**, the volts for speeding up.

- When it rolls, the motors speed up the robot's **mass**.
- When it spins, they speed up the same mass, but now it matters **where** the mass is. Weight near the middle hardly moves. Weight in the corners moves as much as the wheels do.

So the ratio of the two tells you where the weight is:

**MOI = mass × R² × (kA spinning / kA rolling)**

`R` is the distance from the middle of the robot to a wheel. If all the weight sat exactly over the wheels, spinning would be as hard as rolling. The ratio would be 1, and MOI = mass × R². A real robot has much of its weight further in, so its ratio is below 1.

> **PathPlanner writes it differently**
>
> Its guide says `mass × (trackwidth / 2) × kA_angular / kA_linear`. There, `kA_angular` is in volts for each **radian** per second, per second. Ours comes from the wheel's speed in meters per second. When the robot turns by one radian, a wheel rolls `R` meters, so the two differ by a factor of `R`. That is where our second `R` comes from. Both give the same answer. (For a swerve, "trackwidth / 2" has to be the distance to the wheels, and not half of the frame.)

### In code

In Chapter 33, `rollStraight` held every wheel at 0 degrees. For spinning, each wheel has to stand across the line to the middle. So the method needs an angle. In `Module.java`, `roll` replaces `rollStraight`, and the module now remembers where it sits:

```java
    private final Translation2d location;

    // in the constructor:
        location = constants.location();
```

```java
    /** Hold the wheel at one angle, and give the drive motor plain volts: SysId's rolling tests (Section 33.5). */
    public void roll(Rotation2d angle, double driveVolts) {
        io.setDriveVolts(driveVolts);
        io.setSteerAngle(angle);
    }
```

```java
    /** Where the module sits, from the robot's center. */
    public Translation2d getLocation() {
        return location;
    }
```

`Drive.java` uses it for both:

```java
    /** The same volts on all four drive motors, with every wheel held straight ahead: SysId's rolling tests (Section 33.5). */
    public void runDriveVolts(double volts) {
        for (Module module : modules) {
            module.roll(Rotation2d.kZero, volts);
        }
    }
```

```java
    /** The same volts on all four drive motors, with the wheels along a circle: the robot spins in place (Section 39.7). */
    public void runSpinVolts(double volts) {
        for (Module module : modules) {
            module.roll(module.getLocation().getAngle().plus(Rotation2d.kCCW_90deg), volts);
        }
    }
```

`module.getLocation().getAngle()` is the direction from the middle of the robot to the module. A quarter turn more, and you have the direction in which that corner moves when the robot turns to the left.

`Characterization` gets a third routine. The new parts are `spinning`, `testSpinning`, and `pointWheels`:

```java
package frc.robot.commands;

import static edu.wpi.first.units.Units.Second;
import static edu.wpi.first.units.Units.Seconds;
import static edu.wpi.first.units.Units.Volts;

import edu.wpi.first.units.measure.Voltage;
import edu.wpi.first.wpilibj2.command.Command;
import edu.wpi.first.wpilibj2.command.Commands;
import edu.wpi.first.wpilibj2.command.sysid.SysIdRoutine;
import frc.robot.subsystems.drive.Drive;
import java.util.function.BooleanSupplier;
import java.util.function.Consumer;
import org.littletonrobotics.junction.Logger;

/** SysId for the drive: four tests that roll the robot, four that turn its modules (Chapter 33), four that spin it. */
public class Characterization {
    // Volts and time together are the fence: at 4 volts, no test can roll 2 meters (Section 33.5).
    private static final double ROLL_RAMP_VOLTS_PER_SECOND = 1.0;
    private static final double ROLL_STEP_VOLTS = 4.0;
    // The modules spin freely in the air, so half the volts are plenty.
    private static final double STEER_RAMP_VOLTS_PER_SECOND = 0.5;
    private static final double STEER_STEP_VOLTS = 2.0;

    private static final double RAMP_SECONDS = 4.0;
    private static final double STEP_SECONDS = 1.5;
    // Time for the wheels to turn to where they belong before the robot moves.
    private static final double STRAIGHTEN_SECONDS = 1.0;

    private final Drive drive;
    private final SysIdRoutine rolling;
    private final SysIdRoutine steering;
    private final SysIdRoutine spinning;

    public Characterization(Drive drive) {
        this.drive = drive;
        rolling = routine(
            "Rolling", ROLL_RAMP_VOLTS_PER_SECOND, ROLL_STEP_VOLTS, volts -> drive.runDriveVolts(volts.in(Volts)));
        steering = routine(
            "Steering", STEER_RAMP_VOLTS_PER_SECOND, STEER_STEP_VOLTS, volts -> drive.runSteerVolts(volts.in(Volts)));
        // The same volts as rolling, so that the two answers can be compared (Section 39.7).
        spinning = routine(
            "Spinning", ROLL_RAMP_VOLTS_PER_SECOND, ROLL_STEP_VOLTS, volts -> drive.runSpinVolts(volts.in(Volts)));
    }

    /**
     * The slow ramp: the volts climb steadily from zero. Which routine? Asked once, when the test starts.
     *
     * @param direction forward or reverse
     * @param testSteering true to turn the modules, wheels in the air
     * @param testSpinning true to spin the robot in place
     */
    public Command quasistatic(
            SysIdRoutine.Direction direction, BooleanSupplier testSteering, BooleanSupplier testSpinning) {
        return choose(
                steering.quasistatic(direction),
                spinning.quasistatic(direction),
                rolling.quasistatic(direction),
                testSteering, testSpinning)
            .withName("SysId Quasistatic " + direction);
    }

    /**
     * The sudden step: all the volts at once. Which routine? Asked once, when the test starts.
     *
     * @param direction forward or reverse
     * @param testSteering true to turn the modules, wheels in the air
     * @param testSpinning true to spin the robot in place
     */
    public Command dynamic(
            SysIdRoutine.Direction direction, BooleanSupplier testSteering, BooleanSupplier testSpinning) {
        return choose(
                steering.dynamic(direction).withTimeout(STEP_SECONDS),
                spinning.dynamic(direction).withTimeout(STEP_SECONDS),
                rolling.dynamic(direction).withTimeout(STEP_SECONDS),
                testSteering, testSpinning)
            .withName("SysId Dynamic " + direction);
    }

    private Command choose(
            Command steeringTest, Command spinningTest, Command rollingTest,
            BooleanSupplier testSteering, BooleanSupplier testSpinning) {
        return Commands.either(
            steeringTest,
            Commands.either(
                pointWheels(() -> drive.runSpinVolts(0.0)).andThen(spinningTest),
                pointWheels(() -> drive.runDriveVolts(0.0)).andThen(rollingTest),
                testSpinning),
            testSteering);
    }

    /** Turn every wheel to where the test needs it, and wait there for a moment. */
    private Command pointWheels(Runnable point) {
        return drive.run(point).withTimeout(STRAIGHTEN_SECONDS);
    }

    /** One SysId routine. AdvantageKit records which test is running, and the modules' inputs hold the rest (Section 25.5). */
    private SysIdRoutine routine(
            String name, double rampVoltsPerSecond, double stepVolts, Consumer<Voltage> runVolts) {
        return new SysIdRoutine(
            new SysIdRoutine.Config(
                Volts.of(rampVoltsPerSecond).per(Second),
                Volts.of(stepVolts),
                Seconds.of(RAMP_SECONDS),
                state -> Logger.recordOutput("SysId/" + name + "State", state.toString())),
            new SysIdRoutine.Mechanism(runVolts, null, drive, name));
    }
}
```

In `RobotContainer`, the four driver bindings hand over the left bumper as well:

```java
        controller.povUp().and(RobotModeTriggers.test()).whileTrue(
            characterization.quasistatic(Direction.kForward, controller.rightBumper(), controller.leftBumper()));
```

Do the same for the other three, and add a line to the driver's table: `Test, LB + D-pad: SysId, spinning`. In `CharacterizationTest`, every call to `quasistatic` and `dynamic` needs one more argument, `() -> false`, at the end.

### What the simulator says, and why it is wrong

Run it: driver's controller, Test mode, left bumper, and the four directions. Then load it into SysId with `SysId/SpinningState` and the entries from Section 33.6 (`Drive/FrontLeft/...`, type **Simple**, units **Meters**).

You will get **the same kA** as for rolling, about 0.32. The ratio is 1. With our numbers, R = 0.279 meters and 15 kilograms:

```text
MOI = 15 × 0.279 × 0.279 × 1.0 = 1.17
```

That is almost twice our estimate. Is the estimate bad?

No. The **simulator** cannot answer this question. Each pretend module pushes a weight of its own and knows nothing of the other three. There is no robot in there that has a middle. It behaves as if all the weight sat right over the wheels, because that is how we built it.

So leave 0.625 in PathPlanner. The method is ready. The number needs a robot (Section 39.10, Step 5).

> **The most useful question about a simulator**
>
> Not "is it accurate?" but "does it **contain** the thing that I am asking about?" Our simulator contains friction, gravity, and now a battery. It does not contain slipping wheels, a robot that tips, or a middle. For those questions, its answers are not inaccurate. They are made up.

Commit: `Ch39: Measure how hard the robot is to turn`.

---

## 39.8 Faster, Within a Budget

Now we may ask for more. How much more?

### The hardest moment

Follow the carriage upward. It fights gravity all the way. It fights friction all the way. Its speed grows, and that costs volts. And until it reaches its cruise speed, it also pays for speeding up. The hardest moment is right **before** the cruise speed: everything at once.

**volts = kG + kS + kV × cruise speed + kA × acceleration**

| | kG | kS | kV × cruise | kA × acceleration | Together |
|---|---|---|---|---|---|
| Elevator now: 1.0 m/s, 2 m/s² | 0.25 | 0.10 | 7.70 | 0.05 | **8.10 V** |
| Elevator: 1.2 m/s, 6 m/s² | 0.25 | 0.10 | 9.24 | 0.16 | **9.75 V** |
| Elevator: 1.4 m/s, 6 m/s² | 0.25 | 0.10 | 10.78 | 0.16 | **11.29 V** |
| Arm now: 0.5 rot/s, 1.5 rot/s² | 0.33 | 0.15 | 3.60 | 0.13 | **4.21 V** |
| Arm: 1.0 rot/s, 4 rot/s² | 0.33 | 0.15 | 7.20 | 0.34 | **8.02 V** |

A fresh battery has more than 12 volts, so even 1.4 meters per second looks fine. In the shop, on a full battery, it **is** fine. Then comes the last minute of a match. In our practice match, the battery sank to 10.8 volts, and that is a good battery.

So we set a budget: **no mechanism may need more than 10 volts.** What is above that is for bad days.

`PositionConfig` can work it out:

```java
    /**
     * The volts for the hardest moment of a move: still speeding up, almost at the top speed, on the way up (Section 39.8).
     * The battery has to have at least this many left, or the mechanism falls behind its profile.
     */
    public double hardestVolts() {
        return kG + gains.feedforwardVolts(motion.cruiseSpeed(), motion.acceleration());
    }
```

Look at the table again. For our light elevator, speeding up is nearly free, and speed is what costs. That is why the acceleration triples, and the cruise speed grows by only a fifth. With a heavy carriage, it can be the other way around. Do the sum before you choose.

> **Volts are not the only limit**
>
> 6 meters per second squared shakes everything that is bolted to the carriage. A real robot may rock, a chain may skip, and a piece may fly out of the intake. Our simulator has no opinion on that. On a real robot, go up in steps, and **watch the robot**, not the graph.

### Change it

In `ElevatorConstants`: `CRUISE_METERS_PER_SECOND` becomes **1.2**, and `ACCELERATION_METERS_PER_SECOND_SQUARED` becomes **6.0**. In `ArmConstants`: `CRUISE_ROTATIONS_PER_SECOND` becomes **1.0**, and `ACCELERATION_ROTATIONS_PER_SECOND_SQUARED` becomes **4.0**.

Play the match, and put the two logs side by side. (In PowerShell, the quotes are needed.)

```bash
./gradlew practiceMatch
./gradlew tuningReport "-Pbefore=logs/before-tuning.wpilog"
```

```text
Arm
  moves                           10        10
  average time (s)             0.660     0.404
  slowest move (s)             0.840     0.500
  worst lag (rotations)        0.002     0.001
  highest current (A)         18.750    25.508

Elevator
  moves                            6         6
  average time (s)             1.340     0.920
  slowest move (s)             1.340     0.920
  worst lag (rotations)        0.013     0.013
  highest current (A)         12.391    15.935
```

(Simulator numbers, on the left before, on the right after.)

Four tenths of a second less for every trip of the elevator, a quarter of a second less for the arm, and no more lag than before. The current went up a little, and it is far below the limits. Beautiful. Commit it?

First, the tests.

### Two red tests

```bash
./gradlew test
```

```text
ElevatorTest > eightyCentimetersTakeAsLongAsTheHandMathSays() FAILED
AutoRoutinesTest > whileItIsTallItDrivesSlowly() FAILED
    0.7227308176162265 m/s while tall, after 2.1000000000000014 s
```

The first one is honest work. The test says "1.3 seconds," and we have just changed that. The new hand math: 0.8 / 1.2 + 1.2 / 6.0 = **0.87 seconds**. Change the comment in the test, and `runFor(1.1)` becomes `runFor(0.7)`.

The second one is different. Do **not** touch that test. It is right.

Remember Section 36.3: while the robot is tall, it drives slowly, because a tall robot tips. The marker `Raise` was placed so that the carriage passes half a meter only when the robot has slowed down. The old elevator took 0.75 seconds for that. The new one:

```text
speeding up:    1.2 / 6.0 = 0.20 s, and 0.12 m
the rest:       (0.50 - 0.12) / 1.2 = 0.32 s
together:       0.52 s
```

It is tall a quarter of a second **earlier**, and the robot is still at 0.72 meters per second. We made the elevator better, and the autonomous became dangerous.

You did not think of that. Neither did we. A test from three chapters ago did.

> **This is what tests are for**
>
> Nobody wrote `whileItIsTallItDrivesSlowly` because of a faster elevator. Somebody wrote down a rule, once, and the computer has checked it on every push since. When you tune a robot, you change numbers that other people have built on. You cannot remember all of their reasons. Tests can.

### Move the markers

Later means the marker must move toward the end of the path. In PathPlanner, in `Mark To Goal`, move `Raise` from 0.45 to **0.60**. In `Piece To Goal`, move it from 0.30 to **0.45**.

If you try smaller steps, you may be surprised. With 0.50 in the first path, the test failed with exactly the same number, down to the last digit. PathPlannerLib plans a path as a row of points about 20 centimeters apart, and a marker takes effect at one of them. A small move of the marker can change nothing at all, and the next small move a lot. So test, and leave some room.

Both tests are green again. And the points?

| In the simulator | First point | Second point |
|---|---|---|
| Before | 3.8 s | 11.5 s |
| After | 3.8 s | 11.5 s |

The same! All this work, and the autonomous is not one tenth faster. That is worth understanding. In the autonomous, the lift goes up **while the robot drives**. The robot was never waiting for the elevator, so a faster elevator has nobody to help. If you want the points sooner, tune the driving.

In teleop, it is different. There, the operator presses **Y** and waits. Every trip is 0.4 seconds shorter, and that counts every time.

> **Tune what somebody is waiting for**
>
> Before you make anything faster, ask who waits for it. If the answer is "nobody," leave it slow. Slow is quieter, uses less battery, and breaks less.

Commit: `Ch39: Faster mechanisms, and later markers`.

---

## 39.9 Tests: Twenty-Four More

### The numbers

In `MotorGainsTest`, one new test, and one more line in an old one:

```java
    @Test
    void speedingUpCostsVoltsAndSlowingDownGivesThemBack() {
        // The elevator, for one meter (Section 39.4): 0.1 + 7.7 * 1.2 = 9.34, and 0.026 * 6 = 0.156.
        MotorGains elevator = new MotorGains(0.1, 7.7, 0.026, 60.0, 0.0);

        assertEquals(9.496, elevator.feedforwardVolts(1.2, 6.0), 1e-9);
        assertEquals(9.184, elevator.feedforwardVolts(1.2, -6.0), 1e-9);
        assertEquals(0.00364, elevator.perRotation(0.14).kA(), 1e-9);
    }
```

```java
    @Test
    void aNegativeGainIsRefused() {
        assertThrows(IllegalArgumentException.class, () -> new MotorGains(0.2, 3.85, -2.0, 0.0));
        assertThrows(IllegalArgumentException.class, () -> new MotorGains(0.2, 3.85, -0.1, 2.0, 0.0));
    }
```

`CurrentLimitsTest.java`, in the test folder's `util`:

```java
package frc.robot.util;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

/** A limit of zero is a robot that does not move (Section 39.3). */
class CurrentLimitsTest {
    @Test
    void aLimitOfZeroIsRefused() {
        assertThrows(IllegalArgumentException.class, () -> new CurrentLimits(0.0, 20.0));
        assertThrows(IllegalArgumentException.class, () -> new CurrentLimits(40.0, 0.0));
        assertDoesNotThrow(() -> new CurrentLimits(40.0, 20.0));
    }
}
```

`PretendBatteryTest.java` checks the table from Section 39.3:

```java
package frc.robot.util;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

/** The hand math from Section 39.3. No robot, no HAL. */
class PretendBatteryTest {
    @Test
    void itSagsByAmpsTimesResistance() {
        // 100 A leave 12.8 - 100 * 0.020 = 10.8 V, and 100 A at 10.8 V are 1080 W.
        assertEquals(10.8, PretendBattery.loadedVolts(12.8, 1080.0), 1e-9);
    }

    @Test
    void whenNobodyPullsItRecovers() {
        PretendBattery battery = new PretendBattery();
        battery.take(500.0);
        battery.take(580.0);   // two motors, one bill
        battery.endLoop();
        assertEquals(10.8, battery.getVolts(), 1e-9);

        battery.endLoop();
        assertEquals(12.8, battery.getVolts(), 1e-9);
    }

    @Test
    void moreThanItHasIsNotAnError() {
        // The most this battery can give is at half of its volts. A square root below zero would be NaN.
        assertEquals(6.4, PretendBattery.loadedVolts(12.8, 5000.0), 1e-9);
    }
}
```

And `PretendMotorTest.java` checks that each limit bites where it should:

```java
package frc.robot.util;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.first.math.system.plant.DCMotor;
import org.junit.jupiter.api.Test;

/** Each limit works at its own speed (Section 39.3). No robot, no HAL. */
class PretendMotorTest {
    private static final DCMotor KRAKEN = DCMotor.getKrakenX60(1);

    private final PretendBattery battery = new PretendBattery();
    private final PretendMotor motor = new PretendMotor(KRAKEN, new CurrentLimits(60.0, 25.0), battery);

    @Test
    void aStalledMotorMeetsTheStatorLimit() {
        motor.give(12.0, 0.0);

        assertEquals(60.0, motor.getStatorAmps(), 1e-6);
        assertTrue(BatteryMath.supplyAmps(60.0, motor.getVolts(), 12.8) < 25.0, "the battery hardly notices");
    }

    @Test
    void aFastMotorMeetsTheSupplyLimit() {
        motor.give(12.8, 0.8 * KRAKEN.freeSpeedRadPerSec);

        assertTrue(motor.getStatorAmps() < 60.0);
        assertEquals(25.0, BatteryMath.supplyAmps(motor.getStatorAmps(), motor.getVolts(), 12.8), 1e-6);
    }

    @Test
    void aGentleWishIsGranted() {
        assertEquals(0.5, motor.give(0.5, 0.0), 1e-9);
    }

    @Test
    void aBrakingMotorShowsNegativeAmps() {
        motor.give(3.0, 0.5 * KRAKEN.freeSpeedRadPerSec);   // it turns faster than 3 V would make it

        assertTrue(motor.getStatorAmps() < 0.0);
    }

    @Test
    void theBatteryGetsTheAverageBillOfTheLoop() {
        motor.give(1.0, 0.0);
        motor.give(0.0, 0.0);
        motor.payBattery();
        battery.endLoop();

        double watts = 1.0 / KRAKEN.rOhms;   // 1 V on a stalled motor
        assertEquals(PretendBattery.loadedVolts(12.8, watts / 2.0), battery.getVolts(), 1e-9);
    }
}
```

You may ask why we test a **simulator**. Because we make decisions with it. If it is wrong about the battery, our limits are wrong, too.

### The budget

This is the shortest test of the chapter, and perhaps the most useful one. In `subsystems/mechanism`, `VoltsBudgetTest.java`:

```java
package frc.robot.subsystems.mechanism;

import static org.junit.jupiter.api.Assertions.assertTrue;

import frc.robot.subsystems.arm.ArmConstants;
import frc.robot.subsystems.elevator.ElevatorConstants;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Nobody may ask a mechanism for more volts than a tired battery has (Section 39.8). */
class VoltsBudgetTest {
    private static final double TIRED_BATTERY_VOLTS = 10.0;

    @Test
    void everyMechanismKeepsUpWithATiredBattery() {
        for (PositionConfig config : List.of(ElevatorConstants.CONFIG, ArmConstants.CONFIG)) {
            double volts = config.hardestVolts();
            assertTrue(volts <= TIRED_BATTERY_VOLTS, config.name() + " needs " + volts + " V. Slow it down.");
        }
    }
}
```

From now on, nobody can type 1.4 meters per second the night before an event without a red test. It does not forbid it. It asks for a conversation.

### The fences

`MechanismSysIdTest.java` runs every test on both pretend machines:

```java
package frc.robot.subsystems.mechanism;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.first.hal.HAL;
import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.wpilibj.simulation.DriverStationSim;
import edu.wpi.first.wpilibj.simulation.SimHooks;
import edu.wpi.first.wpilibj2.command.Command;
import edu.wpi.first.wpilibj2.command.CommandScheduler;
import edu.wpi.first.wpilibj2.command.sysid.SysIdRoutine.Direction;
import frc.robot.subsystems.arm.Arm;
import frc.robot.subsystems.arm.ArmConstants;
import frc.robot.subsystems.arm.ArmIOSim;
import frc.robot.subsystems.elevator.Elevator;
import frc.robot.subsystems.elevator.ElevatorConstants;
import frc.robot.subsystems.elevator.ElevatorIOSim;
import frc.robot.superstructure.Superstructure;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

/** The SysId tests of the mechanisms never reach a hard stop, and they end at rest (Section 39.5). */
class MechanismSysIdTest {
    private Elevator elevator;
    private Arm arm;
    private Superstructure superstructure;
    // The highest and the lowest place since the last start of a test.
    private double highestMeters;
    private double highestDegrees;

    @BeforeEach
    void setUp() {
        HAL.initialize(500, 0);
        SimHooks.pauseTiming();
        DriverStationSim.setEnabled(true);
        DriverStationSim.notifyNewData();
        elevator = new Elevator(new ElevatorIOSim(0.0));
        arm = new Arm(new ArmIOSim(Rotation2d.kZero));
        superstructure = new Superstructure(elevator, arm);
    }

    @AfterEach
    void tearDown() {
        CommandScheduler.getInstance().cancelAll();
        CommandScheduler.getInstance().unregisterAllSubsystems();
        DriverStationSim.resetData();
        DriverStationSim.notifyNewData();
        SimHooks.resumeTiming();
    }

    private void runFor(double seconds) {
        for (int loop = 0; loop < Math.round(seconds / 0.02); loop++) {
            CommandScheduler.getInstance().run();
            SimHooks.stepTiming(0.02);
            highestMeters = Math.max(highestMeters, elevator.getHeightMeters());
            highestDegrees = Math.max(highestDegrees, arm.getAngle().getDegrees());
        }
    }

    /** Home in teleop, and then switch to Test mode, as people do. */
    private void homeAndGoToTestMode() {
        CommandScheduler.getInstance().schedule(superstructure.home());
        runFor(3.0);
        assertTrue(elevator.isHomed());
        DriverStationSim.setTest(true);
        DriverStationSim.notifyNewData();
        highestMeters = 0.0;
        highestDegrees = -90.0;
    }

    private void runWholeTest(Command test) {
        CommandScheduler.getInstance().schedule(test);
        runFor(20.0);
        assertFalse(test.isScheduled(), "a test has to end by itself");
    }

    @ParameterizedTest
    @EnumSource(Direction.class)
    void theElevatorStaysBetweenItsFences(Direction direction) {
        homeAndGoToTestMode();
        runWholeTest(superstructure.testElevator(elevator.sysId().quasistatic(direction)));
        runWholeTest(superstructure.testElevator(elevator.sysId().dynamic(direction)));

        assertTrue(highestMeters > 0.70 && highestMeters < 0.87, "the highest place was " + highestMeters + " m");
        assertEquals(0.0, elevator.getHeightMeters(), ElevatorConstants.TOLERANCE_METERS);
    }

    @ParameterizedTest
    @EnumSource(Direction.class)
    void theArmStaysBetweenItsFences(Direction direction) {
        homeAndGoToTestMode();
        CommandScheduler.getInstance().schedule(superstructure.testArm(arm.sysId().quasistatic(direction)));
        runFor(20.0);
        highestDegrees = -90.0;   // homing had tucked it above the fence
        runWholeTest(superstructure.testArm(arm.sysId().dynamic(direction)));

        assertTrue(highestDegrees > 50.0 && highestDegrees < 77.0, "the highest place was " + highestDegrees);
        assertEquals(ArmConstants.MIN_ANGLE.getDegrees(), arm.getAngle().getDegrees(), 2.0);
    }

    @Test
    void theArmStaysTuckedWhileTheElevatorIsTested() {
        homeAndGoToTestMode();
        CommandScheduler.getInstance().schedule(arm.run(() -> arm.setGoal(Rotation2d.kZero)));
        runFor(1.0);
        assertEquals(0.0, arm.getAngle().getDegrees(), 2.0);   // the arm is out when somebody presses the button

        CommandScheduler.getInstance().schedule(
            superstructure.testElevator(elevator.sysId().quasistatic(Direction.kForward)));
        for (int loop = 0; loop < 400; loop++) {
            runFor(0.02);
            boolean travels = elevator.getHeightMeters() > 0.05;
            assertTrue(!travels || arm.getAngle().getDegrees() > 75.0);
        }
    }

    @Test
    void withoutHomingNothingMoves() {
        DriverStationSim.setTest(true);
        DriverStationSim.notifyNewData();
        CommandScheduler.getInstance().schedule(
            superstructure.testElevator(elevator.sysId().dynamic(Direction.kForward)));
        runFor(3.0);

        assertEquals(0.0, highestMeters, 0.001);
    }

    @Test
    void lettingGoIsOnlyASlowSinking() {
        homeAndGoToTestMode();
        Command test = superstructure.testElevator(elevator.sysId().quasistatic(Direction.kForward));
        CommandScheduler.getInstance().schedule(test);
        runFor(6.0);
        double before = elevator.getHeightMeters();
        assertTrue(before > 0.3, "it should be on its way up, and it is at " + before + " m");

        test.cancel();   // what letting go of the D-pad does
        runFor(1.0);
        double sunk = before - elevator.getHeightMeters();
        assertTrue(sunk > 0.0 && sunk < 0.05, "it sank " + sunk + " m in a second");
    }

    @Test
    void lettingGoOnTheWayToTheStartStopsItToo() {
        homeAndGoToTestMode();
        Command test = superstructure.testElevator(elevator.sysId().quasistatic(Direction.kReverse));   // starts high
        CommandScheduler.getInstance().schedule(test);
        runFor(0.4);
        assertTrue(elevator.getHeightMeters() > 0.1, "it should be on its way to the start");

        test.cancel();
        runFor(1.0);
        assertTrue(elevator.getHeightMeters() < 0.5, "nobody presses the button, and it went on");
    }

    @Test
    void stoppingFromTwiceTheSpeedTakesFourTimesTheWay() {
        assertEquals(0.25, MechanismSysId.stoppingDistance(1.0, 2.0), 1e-9);
        assertEquals(1.0, MechanismSysId.stoppingDistance(2.0, 2.0), 1e-9);
    }
}
```

- **`@ParameterizedTest`** runs one test several times with different values. `@EnumSource(Direction.class)` means "once for every value of this enum," so each of these runs forward and in reverse.
- **`theArmStaysTuckedWhileTheElevatorIsTested`** starts with the arm **out**. Our first version started with it tucked, and stayed green when we deleted the line that tucks it. A test that starts in the easy situation proves nothing about the hard one.
- **`lettingGoOnTheWayToTheStartStopsItToo`**: letting go has to work at every moment, not only during the test itself.

### Spinning, and the report

In `CharacterizationTest`:

```java
    @Test
    void theSpinningTestTurnsOnTheSpot() {
        Command test = characterization.quasistatic(Direction.kForward, () -> false, () -> true);
        CommandScheduler.getInstance().schedule(test);
        double fastest = 0.0;
        for (int loop = 0; loop < 200; loop++) {
            runFor(0.02);
            fastest = Math.max(fastest, drive.getChassisSpeeds().omegaRadiansPerSecond);
        }

        assertTrue(fastest > 2.0, "positive volts must turn it to the left, and it reached " + fastest + " rad/s");
        assertEquals(0.0, drive.getPose().getTranslation().getNorm(), 0.05);
    }
```

And `TuningReportTest.java`, in `logtools`, with a log written by hand:

```java
package frc.robot.logtools;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import frc.robot.logtools.LogFile.Value;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Ten seconds in the life of a lift, one loop per second, written by hand (Section 39.2). */
class TuningReportTest {
    private static final Value TRUE = Value.of(1.0);
    private static final Value FALSE = Value.of(0.0);

    private final LogFile log = new LogFile();

    @BeforeEach
    void setUp() {
        for (int second = 0; second <= 10; second++) {
            log.put("Timestamp", second, Value.of(second * 1e6));
        }
        log.put("DriverStation/Enabled", 0.0, TRUE);
        // Two moves: from 1 to 3, and from 5 to 9.
        log.put("RealOutputs/Lift/AtGoal", 0.0, TRUE);
        log.put("RealOutputs/Lift/AtGoal", 1.0, FALSE);
        log.put("RealOutputs/Lift/AtGoal", 3.0, TRUE);
        log.put("RealOutputs/Lift/AtGoal", 5.0, FALSE);
        log.put("RealOutputs/Lift/AtGoal", 9.0, TRUE);
        log.put("Lift/ProfileRotations", 0.0, Value.of(2.0));
        log.put("Lift/PositionRotations", 0.0, Value.of(2.0));
        log.put("Lift/PositionRotations", 6.0, Value.of(1.7));   // it falls behind in the second move
        log.put("Lift/PositionRotations", 7.0, Value.of(2.0));
        log.put("Lift/CurrentAmps", 0.0, Value.of(10.0));
        log.put("Lift/CurrentAmps", 7.0, Value.of(-30.0));       // braking counts too
    }

    @Test
    void everyMoveIsTimedByItself() {
        TuningReport report = new TuningReport(log);

        assertEquals(List.of("Lift"), report.mechanisms());
        assertEquals(2, report.movesOf("Lift").size());
        assertEquals(3.0, report.average("Lift", TuningReport.Move::seconds), 1e-9);
        assertEquals(4.0, report.highest("Lift", TuningReport.Move::seconds), 1e-9);
        assertEquals(0.3, report.highest("Lift", TuningReport.Move::lag), 1e-9);
        assertEquals(30.0, report.highest("Lift", TuningReport.Move::amps), 1e-9);
    }

    @Test
    void aMoveThatWasCutOffDoesNotCount() {
        log.put("DriverStation/Enabled", 7.0, FALSE);
        log.put("DriverStation/Enabled", 8.0, TRUE);
        log.put("RealOutputs/Lift/AtGoal", 8.0, TRUE);

        assertEquals(1, new TuningReport(log).movesOf("Lift").size());
    }

    @Test
    void noMovesMeansNoAverage() {
        assertTrue(Double.isNaN(new TuningReport(log).average("Winch", TuningReport.Move::seconds)));
    }
}
```

**146 tests, all green.** Commit: `Ch39: Tests for the limits, the fences, and the budget`.

### Make them fail

Break each of these, see which test notices, and put it back:

1. In `MechanismSysId`, let `stoppingDistance` return `0.0`.
2. In `Superstructure`, let `isReadyToTest` always return `true`.
3. In `Superstructure.testElevator`, delete everything that tucks the arm, so that it says `return test.onlyIf(this::isReadyToTest);`.
4. In `PretendMotor`, delete the line that keeps the supply limit.
5. In `ElevatorConstants`, set the cruise speed to 1.4.
6. In `MotorGains.perRotation`, forget to convert `kA`.
7. In `TuningReport`, write `if (false)` where it asks whether the robot is enabled.
8. In `MechanismSysId`, delete `.finallyDo(...)`.

Number 8 stays green. Why? Look for who else takes care of a mechanism when a command ends. (Section 35.6, `hold()`.) The line is a second belt for the same trousers. We keep it, because one day somebody will use this class for a subsystem without a default command.

### The pull request

Fill in the new part of `docs/robot.md` first. It has a table for the gains, one for the limits, and a **tuning log**: the date, the one thing you changed, the report before and after, and whether you kept it.

```markdown
## Tuning (Chapter 39)

Every "pretend" number comes from the simulator. It says that the **method** works, and nothing about a real robot.

| | Elevator, for 1 meter | Arm, for 1 rotation | On the robot |
|---|---|---|---|
| Ks | 0.100 V (pretend) | 0.155 V (pretend) | unknown (needs the robot) |
| Kv | 7.67 V (pretend) | 7.08 V (pretend) | unknown (needs the robot) |
| Kg | 0.246 V (pretend) | 0.328 V (pretend) | unknown (needs the robot) |
| Ka, by hand (Section 39.4) | 0.026 V | 0.085 V | unknown (needs the robot) |
| Angle offset to horizontal | does not have one | -0.004 rotations (pretend) | unknown (needs the robot) |
| Hardest moment of a move | 9.75 V | 8.02 V | must stay below 10 V |

| Current limit | Stator | Supply | Why this number |
|---|---|---|---|
| Drive, each of 4 | 60 A (example) | 35 A (example) | the wheels slip at: unknown (needs the robot) |
| Steering, each of 4 | 40 A (example) | 20 A (example) | |
| Elevator | 60 A (example) | 25 A (example) | |
| Arm | 40 A (example) | 20 A (example) | |
| Intake | 40 A (example) | 20 A (example) | |

| The whole robot | Value | How to find it |
|---|---|---|
| Weight, with battery and bumpers | unknown (needs the robot) | A scale |
| kA rolling, kA spinning | unknown (needs the robot) | Section 39.7 |
| MOI | unknown (needs the robot) | Section 39.7, then PathPlanner's settings |

| Date | What we changed (one thing) | Report before | Report after | Keep it? |
|---|---|---|---|---|
| in the simulator | elevator 1.0 to 1.2 m/s, 2 to 6 m/s²; arm 0.5 to 1.0 rot/s, 1.5 to 4 rot/s² | elevator 1.340 s, arm 0.660 s | elevator 0.920 s, arm 0.404 s | yes, with both `Raise` markers moved |
```

Then push, and open the pull request as in Section 35.14. For the reviewer:

- Does every current limit have a reason next to it?
- Is every simulator number marked as one?
- Which test was changed, and why was that all right? Which one was red, and was **not** changed?
- Play the practice match, and the replay check. Is it still 0 different?

---

## 39.10 On the Real Robot

This section has not been tried on a real robot. All numbers so far come from our simulator. The steps come from the documentation of WPILib, CTRE, and PathPlanner, and from the order in which things can hurt you. Where your robot disagrees with the book, believe the robot.

> **Rules for tuning day**
>
> 1. **All rules from Sections 35.13 and 37.10 still hold.** What is up can come down. Disable, strap or block it, main breaker off, and vent the air before a hand goes in.
> 2. **SysId is plain volts.** Nothing slows the mechanism down but the fences. One person holds the button and looks **only** at the mechanism. A second person has a hand on Enter. Nobody else is within reach.
> 3. **Letting go is the brake.** Before the first test, practice it: "Go," and "Stop," and the thumb is off. Do it three times.
> 4. **If it does something that you did not expect, let go first.** Then think. Never "let us see what happens."
> 5. **Safety glasses for everybody**, also for the person at the laptop.
> 6. **Feel the motors only with the robot off, and carefully.** After ten minutes of testing, a motor can be hot enough to burn you. `TemperatureCelsius` is in the log. Take a break above 60.
> 7. **Change one thing. Commit. Then test.**

### Step 1: Finish Chapter 35 first

Go through your fact sheet. SysId on the drivetrain needs the right wheel size and gear ratios. SysId on the elevator needs a carriage that homes. SysId on the arm needs a CANcoder that is level. If a row still says "unknown," do that row first.

And the big one: `DriveConstants` still has the **Mini Swerve's** numbers, unless you have replaced them. Its limits, gains, and top speed belong to a robot of 15 kilograms.

Measure the true top speed for PathPlanner, too: full stick, a long straight line, a full battery, and plenty of room to stop. Then weigh the robot, with its bumpers and its battery. A bathroom scale under each corner works: add up the four numbers. Write it down, and type both numbers into PathPlanner's settings.

### Step 2: The battery

Take your best battery, fully charged. Tighten its terminals until the cables cannot be turned by hand. Read the volts on the dashboard with the robot disabled: it should be above 12.5.

Write a number on every battery, and write the number of today's battery into the tuning log. If you change the battery between "before" and "after," you have changed two things.

### Step 3: When do the wheels slip?

This is CTRE's method, with a tool that you already have. You need carpet like the one on the field, and a wall that does not mind a robot. **Nobody stands between the robot and the wall, or behind the robot.**

1. Set the drive's stator limit to 120 for this test only. Write "TEST" beside it. Leave the supply limit.
2. Put the robot on the carpet with its front bumper flat against the wall. All four wheels point straight ahead.
3. **Test** mode. Hold the driver's D-pad **up**, without a bumper: the slow ramp from Section 33.5. The volts climb, and the robot pushes. Let go as soon as you see or hear a wheel turn. A second or two of pushing is enough, because a motor that stands still gets hot quickly.
4. In AdvantageScope, put `Drive` > `FrontLeft` > `DriveCurrentAmps` and `DriveVelocityMetersPerSecond` into one graph. The current climbs with the volts. At one moment, the speed leaves zero, and the current drops. The highest current just before that is where this wheel slips.
5. Look at all four modules. Take the **lowest** number, and set the stator limit a little below it.

If the ramp ends at 4 volts and nothing slips, your robot grips well, or it is heavy. Then 60 or 80 is a fine limit. Compare with your hand math from Section 39.3.

Put the limit in, take the word "TEST" out, and commit.

### Step 4: SysId on the drivetrain

Sections 33.7 and 33.8 have all the steps: four rolling tests on carpet, with space, and four steering tests with the wheels in the air. New `DRIVE_GAINS` and `STEER_GAINS` for your fact sheet.

### Step 5: Spin it

On carpet, with two meters of free space **all around**. Loose cables off. Driver's controller, **Test** mode, hold the **left bumper**, and then D-pad up, down, right, and left. Up and right turn it to the left.

Analyze rolling and spinning from the **same** log, for the same module, on the same day. Write down both Ka, and then:

```text
MOI = mass × R × R × (Ka spinning / Ka rolling)
```

| What you get | What it means |
|---|---|
| The ratio is somewhere between 0.3 and 0.9 | Plausible. Type the MOI into PathPlanner |
| The ratio is above 1 | More weight outside the wheels than inside? That would be a strange robot. Probably Ka is bad: the wheels slipped, or the step was over too soon |
| Two modules give very different answers | Wheels slip, or one drags. Do Step 3 first |

Ka is the hardest of the gains to measure, as you saw in Section 39.6. Do it three times. If the three answers are far apart, take the average, and write "rough" beside it. PathPlanner's own estimate, the even box, is your sanity check.

### Step 6: SysId on the elevator

Keep Chapter 35's slow speeds for now. Then lower the volts for the first round: a step of **2** volts in the plan, not 4.

1. Robot on the floor, not on blocks. Look up: is there a ceiling, a lamp, or a beam above the elevator?
2. Check the fences with a tape. Where is 0.15 meters, and where is 0.85? Mark both on the elevator with bright tape, so that everybody can see where it must turn around.
3. **Teleop**, and home it. Go to LOW once, slowly. It has to behave.
4. Disable. **Test**. Elevator at the bottom.
5. Left bumper, D-pad **up**. The thumb is ready. It must slow down **before** the upper tape. If it is not slowing down when it reaches the tape, let go, and find out why.
6. Then **down**, **right**, and **left**.
7. If all four were boring, set the step to 4 volts, and do them again in a **new** log. Those are the ones to analyze.

Compare Kg and Ks with what the robot weighed in Section 35.13. They should agree within a few hundredths of a volt. Compare Kv with the hand math: 12 divided by the free speed. A real one is often a little higher.

### Step 7: SysId on the arm

The same, with the right bumper. Tape the arm's circle on the floor, and stay out of it. Before you believe the gains, read **Angle offset to horizontal**. If it is more than 2 or 3 degrees, fix the CANcoder's offset, and do the tests again.

Test it **with** the intake on it, the way it plays. An arm without its intake is a different arm.

### Step 8: Faster

Now Section 39.8, with your numbers.

1. Work out `hardestVolts()` for the speed that you want. Run the tests. The budget test has to be green.
2. Go there in **three** steps, not in one. After each step: five trips from STOW to HIGH and back, one log, one tuning report. Compare with the step before.
3. Stop when one of these happens: the lag jumps, the robot rocks, something rattles, or somebody takes a step back.
4. Go back one step. That is your speed.
5. Did a `Raise` marker have to move? Run all the tests, and then the autonomous, with an empty field around the robot.

### Step 9: A whole match, and a tired battery

Play a practice match with your drivers, two and a half minutes, as in Section 38.10. Then a second one **on the same battery**.

| Compare | What you want |
|---|---|
| Lowest volts in the match report | Above 8 in both matches. Below 7 is too close |
| `SystemStats` > `BrownedOut` | Never |
| Average time of a move, first match against second | Nearly the same. That is what the budget was for |
| Lag, first match against second | The same. If it grows, your speeds need more volts than the battery has |

If the volts sink too low, look at who takes the amps (`Power`), and lower **that** supply limit by a quarter. Then ask the drivers whether they feel a difference. Often, they do not.

### When something looks wrong

| What you see | What it usually means |
|---|---|
| "No SysId test: home the elevator..." | The elevator is not homed, or it is not at the bottom. Teleop, Start, wait, then Test |
| It goes to the start, and then nothing | It never came within the tolerance of the start. kG or kP is off. Section 35.13, Step 7 |
| The test ends almost at once | The fences are too close together for this many volts. Lower the step |
| SysId shows a negative Kg | The motor's direction and the position's direction disagree, or the wrong Analysis Type |
| SysId closes, or says that a test has no data | You opened the raw log. Export it first (Section 39.6) |
| Lag grows when you lower a current limit | The limit is too low for what the profile asks. Raise it, or ask for less |
| The robot drives a path more slowly than before | Did somebody change the settings in PathPlanner? Its current limit and top speed decide how carefully it plans (Section 39.3) |
| It is fine in the shop and slow at the event | The battery, the terminals, or a tired motor. Compare the log with your best one before you touch a gain |
| After a repair, nothing fits | The mechanism is a different one now. Weigh it again (two minutes), and SysId if the weight changed a lot |

Commit your numbers, one commit for each step:

```bash
git add .
git commit -m "Ch39: Measured limits, gains, and speeds of our robot"
git push
```

---

## 39.11 What You Built

- **A tuning report** that puts before and after side by side.
- **A battery that sags**, and a simulator that is a little less kind than it was.
- **Two current limits for every motor**, with a reason for each.
- **SysId for mechanisms that have ends**, behind five fences.
- **A measurement of how hard the robot is to turn**, ready for the robot that can answer it.
- **A budget of volts**, which a test defends.
- **An elevator and an arm that need about a third less time**, in the simulator, and an autonomous that is still safe.
- **Twenty-four new tests.** 146 in all.

> **What comes next**
>
> Your robot is as fast as you dare, and you can say why. What comes next is a practice field, a drive team, and a season. The robot will change, and a number that was right in the shop will be wrong at an event. You know what to do then: measure, change one thing, and measure again.

---

## Chapter Summary

> **What you learned in Chapter 39**
>
> * Tuning is **measure, change one thing, measure again**. Without the first measurement, there is no tuning, only typing.
> * "Slow" has three causes: it is **asked** for too little, it cannot **follow**, or the **battery** is not there.
> * A battery loses volts with every amp: about **2 volts for each 100 amps**. Too many at once is a brownout.
> * The **stator** limit protects the motor and the carpet. The **supply** limit protects the battery. Choose the stator limit first.
> * A mechanism with ends needs **fences**, and the fence has to know the **stopping distance**: twice as fast, four times as far.
> * Gravity is an acceleration, so a mechanism's **kA** is its kG divided by 9.8.
> * A tool always gives you a number. Have a **guess of your own** first, and find out why they disagree.
> * Ask of every simulator: does it **contain** the thing that I am asking about?
> * The hardest moment of a move is just before cruise speed, going up. Keep it inside a **budget of volts**, for the tired battery at the end of the match.
> * Tune what somebody is **waiting** for.
> * New Java: **`mapToDouble`** with `average` and `max`, **`OptionalDouble`** with `orElse`, `ToDoubleFunction`, a **second constructor** for a record, and `@ParameterizedTest`.

---

## Exercises

### Practice

**1. Numbers from a stream.** What does each line give you? Decide first, and then try it.

```java
List<Double> volts = List.of(12.5, 11.0, 9.5);

volts.stream().mapToDouble(v -> v).min().orElse(0.0)
volts.stream().mapToDouble(v -> v).average().orElse(0.0)
volts.stream().filter(v -> v < 9.0).mapToDouble(v -> v).max().orElse(-1.0)
volts.stream().filter(v -> v < 9.0).mapToDouble(v -> v).sum()
```

Why does `sum()` need no `orElse`?

**2. How far does it still go?** Fill in the table by hand.

| Speed | Braking | Distance |
|---|---|---|
| 1.2 m/s | 6 m/s² | |
| 2.4 m/s | 6 m/s² | |
| 0.4 rot/s (arm) | 1.6 rot/s² | |

An elevator has 1.0 meter of travel and must stop 0.10 meters before its end. It may brake with 6 m/s². What is the fastest that it may still go at a height of 0.60 meters?

**3. Battery math.** A battery has 12.6 volts at rest, and 0.020 ohms.

1. How many volts are left at 150 amps?
2. Your team wants to stay above 10 volts. How many amps may the whole robot take?
3. An old battery has 0.035 ohms. How many volts are left at 150 amps now?
4. A robot has four drive motors with a supply limit of 70 amps each. All four reach it. What happens with the good battery?

**4. When do they slip?** Work out the slip current for a robot of 50 kilograms with 3 inch wheels and 5.5 to 1 gears, with Section 39.3's numbers for a Kraken. Then put your own robot in.

**5. Which box?** The report shows a problem. Where would you look first: the profile, the gains, the limits, or the battery?

1. The average time is 1.3 s in the first match and 1.6 s in the fifth. The lag has grown, too.
2. The lag is 0.001 rotations, and the operator says that the arm is too slow.
3. The lag jumped from 0.01 to 0.4 rotations, right after somebody lowered a number in `CurrentLimits`.
4. It arrives on time, and then sinks by two centimeters.

**6. A worse battery.** Give `PretendBattery` a second constructor that takes the resistance, and play the practice match with 0.040 ohms. What is the lowest value now? Which line of the tuning report changes, and why that one? Write a test that says how many volts are left at 600 watts.

### Build (Competition Bot)

Make your robot faster, and know why it is.

1. On branch `tuning`: `TuningReport` and its Gradle task (Section 39.2). Check one of its numbers by hand.
2. Limits, a battery that sags, and the three robots in one match (Section 39.3). Keep one log as `before-tuning.wpilog`.
3. kA, and `MechanismSysId` with its buttons (Sections 39.4 and 39.5).
4. All eight tests in the simulator, and both analyses in the SysId app (Section 39.6).
5. Spinning (Section 39.7).
6. The budget, new speeds, two red tests, and later markers (Section 39.8).
7. Twenty-four tests, **146 in all** (Section 39.9), and the fact sheet.
8. Open the pull request, have it reviewed against Section 39.9's list, wait for green, and merge.
9. On the robot: Section 39.10, Steps 1 to 9. One step at a time, with a commit after each.

When you can say for every number in your three `Constants` files where it comes from, you are done.

> **Checkpoint**
>
> Stuck, or did the build stop working and you cannot find why? Ask your mentor for the **Chapter 39 checkpoint**: a known-good copy of the project at the end of this chapter. Do not copy it over your work. Compare it with yours, file by file (in VS Code, right-click a file and choose **Select for Compare**, then right-click yours and choose **Compare with Selected**), find the difference, and fix your own code. Then commit as usual.

### Reflect

Answer in 2 to 3 sentences each, and add your answers to `reflections.md`:

1. Why do the limits come before the gains, and the gains before the speeds? What goes wrong if you start with the speeds?
2. SysId gave us a Ka that was twenty times too small, and it did not warn us. How did we notice? How would you notice on a robot that has no answer key?
3. We made the elevator faster, and a test about **driving** turned red. Explain it to a teammate who thinks that the test is broken.
4. The simulator says that all three robots in Section 39.3 score two points. Why would the one without limits probably not do that on a real field?
5. The autonomous did not get faster. Was the work wasted? Who profits from it?
6. Your teammate says: "The arm is a little slow. I will raise kP, the acceleration, and the current limit." What do you answer?

If any answer feels shaky, re-read Sections 39.1, 39.6, and 39.8.

### Git

On the `tuning` branch, one commit per idea:

```bash
git add .
git commit -m "Ch39: A report for every move, and two logs side by side"
git add .
git commit -m "Ch39: A battery that sags, and two limits for every motor"
git add .
git commit -m "Ch39: Volts for speeding up"
git add .
git commit -m "Ch39: SysId for mechanisms that have ends"
git add .
git commit -m "Ch39: Gains for the elevator and the arm, from SysId"
git add .
git commit -m "Ch39: Measure how hard the robot is to turn"
git add .
git commit -m "Ch39: Faster mechanisms, and later markers"
git add .
git commit -m "Ch39: Tests for the limits, the fences, and the budget"
git push -u origin tuning
```

Then find out who changed a number, when, and why. That is the question that you will have at every event:

1. Run `git log --oneline -S "CRUISE_METERS_PER_SECOND = 1.2"`. It lists the commits in which that text appeared or went away.
2. Run `git log -p -- src/main/java/frc/robot/subsystems/elevator/ElevatorConstants.java`. That is the life story of one file, with every change.
3. Open the same file in VS Code, right-click the line with the cruise speed, and look at its history (or use `git blame` on the file in the terminal). Which commit does it belong to?
4. Read that commit's message as if you were a stranger. Does it say **why**? If not, what would you write today?

### Collab: The Blind Tuning

Two pairs, or two people.

1. **Secretly**, each side makes one thing about its own copy of the simulated robot worse: a heavier carriage (`CARRIAGE_KILOGRAMS` in `ElevatorIOSim`), more friction, a lower current limit, a battery at 11.8 volts, or a wrong gain. Only **one**.
2. Play a practice match, and give the other side the log. No code, and no hint.
3. With the tuning report, the match report, and AdvantageScope, the other side finds out what it was: the profile, the gains, the limits, or the battery. Write down which number told you.
4. Swap back, and look at the truth. Was there a second explanation that would have fit just as well?
5. Now fix it together, on one branch: one side changes a number, and the other plays the match and reads the report **aloud**. Then switch roles. Every change gets a row in the tuning log, also the bad ones.

### Explore

- **What does everybody else use?** Pick a team that publishes its code, and look for its drive current limits. Does it say why?
- **Torque instead of volts.** With a Phoenix Pro license, a Talon FX can control its current directly (`MotionMagicTorqueCurrentFOC`). Then kS, kG, and kA are in amps. Read CTRE's page about it. Which of our formulas would change?
- **How good is your battery?** Take the log of a real match. At two moments, one calm and one busy, note the volts and the total amps from the power distribution board. The difference in volts, divided by the difference in amps, is the resistance of your battery and its cables. Compare your batteries.
- **A profile that knows the battery.** Look at `MotionMagicExpoVoltage` in CTRE's documentation. It works with kV and kA instead of a cruise speed. What would our volts budget look like there?
- **The two paths.** Could `Goal To Piece` have a shorter slow zone now that the carriage comes down faster? Try it, and let the test tell you.

---

> **Additional Resources**
>
> The book uses WPILib 2026 and Phoenix 6, so the WPILib links go to the 2026 pages.
>
> * **WPILib: Creating an Identification Routine**: [docs.wpilib.org](https://docs.wpilib.org/en/2026/docs/software/advanced-controls/system-identification/creating-routine.html) the four tests, their defaults, and why you should have to hold a button
> * **WPILib: Analyzing Data**: [docs.wpilib.org](https://docs.wpilib.org/en/2026/docs/software/advanced-controls/system-identification/analyzing-gains.html) every box in the Analyzer, and what good and bad data look like
> * **WPILib: Tuning a Vertical Elevator with Motion Profiling**: [docs.wpilib.org](https://docs.wpilib.org/en/2026/docs/software/advanced-controls/introduction/tuning-elevator.html) and **Tuning a Vertical Arm Position Controller**: [docs.wpilib.org](https://docs.wpilib.org/en/2026/docs/software/advanced-controls/introduction/tuning-vertical-arm.html) with simulations in your browser, where nothing can break
> * **WPILib: roboRIO Brownout and Understanding Current Draw**: [docs.wpilib.org](https://docs.wpilib.org/en/2026/docs/software/roborio-info/roborio-brownouts.html) what happens when the volts are gone, and how to plan a robot's current
> * **CTRE: Improving Performance with Current Limits**: [v6.docs.ctr-electronics.com](https://v6.docs.ctr-electronics.com/en/stable/docs/hardware-reference/talonfx/improving-performance-with-current-limits.html) stator, supply, and how to find out when your wheels slip
> * **PathPlanner: Robot Config**: [pathplanner.dev](https://pathplanner.dev/robot-config.html) mass, MOI, and the measurement with SysId
> * **Choreo: Estimating MOI**: [choreo.autos](https://choreo.autos/usage/estimating-moi/) the same measurement, explained by the people of another path planner
> * **Oracle: `DoubleStream`**: [docs.oracle.com](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/util/stream/DoubleStream.html) everything you can ask a stream of numbers

---

*This is the last chapter of the book. You started with a small XRP on a desk, and a program that drove forward and stopped. Now you have the code for a competition robot that can score on its own, that logs every match, and that has a reason behind every number. Take it to the field, and keep measuring. Good luck!*

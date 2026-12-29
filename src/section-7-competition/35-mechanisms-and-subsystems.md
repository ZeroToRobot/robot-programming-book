# Chapter 35: Mechanisms and Subsystems

In Chapter 34, you gave the Mini Swerve eyes, and finished it. It drives, it follows paths, it knows where it is, and it lines up with a tag to the centimeter.

And then it stands there. It cannot pick anything up, and it cannot put anything down. A robot that only drives is a very accurate way of doing nothing.

This chapter starts the last part of the book, and a new robot: the **Competition Bot**. Its drivetrain works like the one you know. On top of it sit three **mechanisms**: an elevator that goes up and down, an arm that swings, and rollers that take in a game piece. In this chapter, you make all three move, and you make them move **together** without hitting each other.

There is something new to fight, too. When you stop driving a swerve module, it stays where it is. When you stop driving an elevator, it falls.

By the end of this chapter, your team will have:

- a new repository for the Competition Bot, which still knows the Mini Swerve's whole history,
- the volts that hold up an elevator and an arm, worked out **by hand** and then measured,
- one class that moves any motor to a place and holds it there, used by two different mechanisms,
- a pretend elevator and a pretend arm with real weight, so that everything can go wrong on your laptop first,
- an intake that knows whether it is holding something,
- a second controller for an **operator**, with one button for each job,
- one rule that keeps the mechanisms out of each other's way, whatever anybody presses,
- and ninety-three green tests.

On the Java side, you will write an **abstract class** of your own: a class that is unfinished on purpose. You will also teach an enum to do math.

> **This is an example robot**
>
> Every team builds a different robot, and yours will not look like the one in this chapter. Ours has an elevator, an arm on the elevator, and a roller intake on the arm, because those three teach nearly everything that the others need. All of its numbers (weights, lengths, gears, CAN IDs) are **made up** for a pretend robot. Wherever you see `EXAMPLE`, your own fact sheet wins. If your robot has a wrist instead of an elevator, you will find that most of the code does not care.

> **Read this before anyone enables**
>
> The Mini Swerve could run into you. This robot can also **drop something on you**, and it has places where a hand can be crushed. An elevator does not stay up when the robot is disabled. Nobody puts a hand, a head, or a tool under a raised carriage or inside the elevator, unless the carriage is **strapped or blocked** and the robot is switched off. The full rules are in Section 35.13. Until your team gets there, everything happens in the simulator.

> **How to split this chapter**
>
> Six meetings.
>
> | Meeting | Sections | Where | Ends with |
> |---|---|---|---|
> | 1 | 35.1 to 35.4 | Anywhere: a new repository, and hand math | The refactor commit, and your numbers in `reflections.md` |
> | 2 | 35.5 to 35.7 | A laptop | An elevator and an arm that compile |
> | 3 | 35.8 and 35.9, with their tests from 35.14 | A laptop | 86 green tests |
> | 4 | 35.10 to 35.12, with the rest of 35.14 | Two people, one laptop | A pretend robot that picks up a pretend piece, and 93 green tests |
> | 5 | 35.13, Steps 1 to 5 | The robot, on blocks | Directions, offset, and measured gravity on the fact sheet |
> | 6 | 35.13, Steps 6 to 8 | The robot | Its first pick-up |

---

## 35.1 Three Machines, Two Kinds

Here is the pretend robot, seen from the side:

```text
                    O  intake
                   /
                  /    arm, 0.60 m, swings from -25 to 95 degrees
                 /
      +---------o      the arm's joint, on the carriage
      |         |
      |         |      elevator, 1.0 m of travel
      |         |
  +---+---------+---+
  |    drivetrain   |  front
  +-o-------------o-+
```

Three mechanisms. But look at what each one has to do:

| Mechanism | What we ask of it | When we stop asking |
|---|---|---|
| Elevator | "Go to 0.95 meters, and stay there" | It sinks |
| Arm | "Go to 35 degrees, and stay there" | It falls |
| Intake rollers | "Pull" or "push" | They stop, and that is fine |

The first two are the same kind of machine. Each one has **a place to be**. One counts meters and the other counts degrees, but the motor inside turns, and gears turn a drum or a joint. If we measure both in *rotations of the thing after the gears*, the code for them is the same code. So we will write it once.

The third one is different. Nobody cares what angle a roller has. It spins, and a sensor says whether it has caught something.

Most mechanisms in FRC are one of these two kinds. A wrist, a turret, a hood, and a climber have a place to be. Rollers, conveyors, and feeders spin. (A shooter's flywheel is a third kind: it has a **speed** to be at. It is in Explore, and it is the drive wheel's loop from Chapter 33 all over again.)

> **Check yourself**
>
> The steering motors of a swerve module also have a place to be, and in Chapter 33 you gave them a loop with friction and feedback, and it worked. Why can we not use exactly the same loop for the arm? (Answer below.)

> **Answer**
>
> Because a steering motor can rest. When it points the right way, nothing pushes it away, so zero volts is the right answer. An arm that is at the right angle still has gravity pulling on it, all the time. With zero volts, it leaves again. We need volts for **standing still**, and that is the subject of Section 35.3.

---

## 35.2 A Robot of Its Own

The Competition Bot needs your swerve code, your pose estimator, your paths, and your vision. It must also be its own project. In March, somebody will fix the Mini Swerve for a demo while somebody else tunes the Competition Bot for an event, and the two must not get in each other's way.

You could copy the folder and start a new repository in it. But then the history is gone: no blame, no "why did we write this line?", none of the work of Chapter 10. Git can do better. A repository can know **more than one remote**.

### Step 1: A new repository with an old history

One person, the owner, does this once. On GitHub, make a new, **empty** repository called `CompetitionBot`: no README, no `.gitignore`, no license. Then:

```bash
git clone https://github.com/OWNER-NAME/MiniSwerve.git CompetitionBot
cd CompetitionBot
git remote rename origin mini-swerve
git remote add origin https://github.com/OWNER-NAME/CompetitionBot.git
git push -u origin main
```

- The last word of `git clone` is the name of the new folder. Without it, you would get a second folder called `MiniSwerve`.
- `git remote rename` gives the old address an honest name. Nothing on GitHub changes.
- `git remote add` gives the name `origin` to the new place, and `git push -u` sends the whole history there.

Look at what you have:

```bash
git remote -v
```

```text
mini-swerve  https://github.com/OWNER-NAME/MiniSwerve.git (fetch)
mini-swerve  https://github.com/OWNER-NAME/MiniSwerve.git (push)
origin       https://github.com/OWNER-NAME/CompetitionBot.git (fetch)
origin       https://github.com/OWNER-NAME/CompetitionBot.git (push)
```

Two robots, one history up to today, and two futures. The release tag `v1.0.0` did not come along, because a push does not send tags by itself. That is good: it was the Mini Swerve's release, and this robot has not earned one yet.

When somebody fixes a bug in the Mini Swerve's drivetrain next month, you can bring that one commit over. That is the Git exercise at the end of this chapter.

Everybody else clones the new repository as usual. Add your teammates as collaborators, as in Chapter 11.

> **On a new robot, protect main first**
>
> Repository settings do not travel with the code. If your Mini Swerve repository required a review and a green check before a merge, switch that on again for `CompetitionBot`, before the first pull request.

### Step 2: What is still true?

The code now says "Mini Swerve" in many places, and most of it is a lie about the new robot. Words are easy. Numbers are dangerous: `DriveConstants` holds another robot's wheels.

**Do not drive the real Competition Bot until every row of this table is done.** Copy it into a new fact sheet, `docs/robot.md`, and give each row a name and a date:

| Fact | Where it lives | How to find it |
|---|---|---|
| Frame size, between wheel centers | `DriveConstants`, and PathPlanner's settings | Tape measure (Section 29.2) |
| Wheel diameter | `DriveConstants`, and PathPlanner's settings | Calipers (Section 29.3) |
| Both gear ratios | `DriveConstants`, and PathPlanner's settings | The module's data sheet, and by hand (Section 29.9) |
| CAN IDs of eight motors, four CANcoders, and the Pigeon | `DriveConstants` | Tuner X, Blink (Section 28.4) |
| Motor and CANcoder directions | `DriveConstants` | The motor check (Section 28.9) |
| CANcoder offsets | `DriveConstants` | Section 29.9 |
| How the Pigeon is mounted | `DriveConstants` | Section 30.4 |
| Drive and steer gains | `DriveConstants` | SysId (Sections 33.7 and 33.8) |
| Weight, with battery and bumpers | PathPlanner's settings | A scale |
| Where the camera sits | `VisionConstants`, and the Limelight | Section 34.9 |

It is a long list, and it is also Chapters 28 to 34 in one table. The first time took you a season. This time it takes an afternoon or two, because the code that asks the questions already exists.

In the simulator, the Mini's numbers do no harm. So while the builders finish the robot, you can write everything else.

### Step 3: Move the furniture

Make a branch. All the work of this chapter happens on it:

```bash
git checkout -b mechanisms
```

Two files are in the wrong room. `PhoenixUtil` (the "try again if a device does not answer" helper) and `MotorGains` (the record from Section 33.3) live in `subsystems.drive`. Now the elevator needs them too, and an elevator should not have to import from the drive.

1. In VS Code's Explorer, drag `PhoenixUtil.java` and `MotorGains.java` from `subsystems/drive` to `util`. If VS Code asks whether to update the imports, say yes. Drag `MotorGainsTest.java` to `src/test/java/frc/robot/util` as well.
2. Check the first line of all three files: `package frc.robot.util;`.
3. In `PhoenixUtil`, the class and `applyWithRetries` were package-private: only the drive could see them (Chapter 20). Write `public` in front of both.
4. Move the two settings `CONFIG_ATTEMPTS` and `CONFIG_TIMEOUT_SECONDS` from `DriveConstants` into `PhoenixUtil`. They were never about the drive. In `ModuleIOTalonFX` and `GyroIOPigeon2`, `DriveConstants.CONFIG_TIMEOUT_SECONDS` becomes `PhoenixUtil.CONFIG_TIMEOUT_SECONDS`.

The top of `PhoenixUtil` now looks like this:

```java
/** Small helpers for every Phoenix 6 device on the robot (Chapters 28 to 30, moved here in Chapter 35). */
public final class PhoenixUtil {
    private PhoenixUtil() {}

    // Applying settings (Section 28.6): how many tries, and how long to wait for each answer.
    private static final int CONFIG_ATTEMPTS = 5;
    public static final double CONFIG_TIMEOUT_SECONDS = 0.25;
```

Then the words: in `Robot.java`, the log's `ProjectName` is now `"Competition Bot"`, and the comments in `Robot`, `RobotContainer`, and `Constants` should name the right robot.

Build. **69 tests, all green**, the same as before. That is the whole point of a **refactor**: the code has a better shape, and it does exactly what it did. Give it a commit of its own, so that nobody has to look for a new feature between moved files:

```bash
git add -A
git commit -m "Ch35: Start the Competition Bot, move shared motor helpers to util"
```

> **If the build cannot find `MotorGains`**
>
> A file still has the old import, or no import at all. While they lived in the same package, `ModuleIOTalonFX` could use `MotorGains` without one. Now it needs `import frc.robot.util.MotorGains;`.

---

## 35.3 How Heavy Is It?

Hold a book out in front of you, with a straight arm. Your hand does not move, and your muscles work the whole time. A motor that holds up an elevator is in the same position.

How many volts does that take? You can work it out before the robot exists. You need one fact about the motor: a Kraken X60, held still, twists with **7.09 Newton-meters** at 12 volts. Half the volts, half the twist.

### The elevator

Our pretend carriage weighs 6 kilograms, with the arm on it. It hangs on a drum, and one turn of the drum lifts it by 0.14 meters. Between the motor and the drum, there is a 9 to 1 gearbox.

1. **The weight, as a force.** 6 kg × 9.8 = **58.8 Newtons**.
2. **The twist on the drum.** Force times radius. The radius is 0.14 / (2 × π) = 0.0223 meters, so 58.8 × 0.0223 = **1.31 Newton-meters**.
3. **The twist on the motor.** The gears share the work: 1.31 / 9 = **0.146 Newton-meters**.
4. **The volts.** 0.146 / 7.09 × 12 = **0.25 volts**.

A quarter of a volt. This number is called **kG**, for gravity. It is the same at every height, because the carriage weighs the same at every height.

### The arm

The arm weighs 4 kilograms, with the intake on it. Its middle is 0.30 meters from the joint. The gearbox is 60 to 1. Hold it **level**, straight out:

1. The weight: 4 × 9.8 = **39.2 Newtons**.
2. The twist on the joint: 39.2 × 0.30 = **11.8 Newton-meters**.
3. On the motor: 11.8 / 60 = **0.196 Newton-meters**.
4. The volts: 0.196 / 7.09 × 12 = **0.33 volts**.

But an arm is not always level. Hold your own arm straight **up** with the book in your hand. It is much easier now: the weight pushes down through your bones instead of twisting your shoulder. What counts is how far out the weight is, sideways. From Chapter 13's triangles, that is the **cosine** of the angle:

```
volts = kG × cos(angle)
```

| Arm angle | Cosine | Volts to hold it |
|---|---|---|
| -20 degrees | 0.94 | 0.31 |
| 0 (level) | 1.00 | 0.33 |
| 35 degrees | 0.82 | 0.27 |
| 60 degrees | 0.50 | 0.17 |
| 90 degrees (straight up) | 0.00 | 0.00 |

So for an arm, kG is the volts at **level**, and the code multiplies by the cosine. This works only if the code's 0 really means level. An arm whose zero is somewhere else gets its help at the wrong moments. Remember that for the real robot.

> **Check yourself**
>
> The builders replace the arm's 60 to 1 gearbox with a 30 to 1 gearbox, "to make it faster." What happens to kG? (Answer at the end of this section.)

### Can the feedback not do this alone?

It can try. Take the arm, with kG left out. At the goal, the error is zero, so the feedback gives zero volts, and the arm sinks. The error grows, the feedback pushes back, and at some point it pushes exactly hard enough. With a kP of 20 volts per rotation:

```
20 × error = 0.33 volts
error = 0.0165 rotations = 6 degrees
```

The arm hangs 6 degrees too low, forever. You have seen this before. In Chapter 15, it was called steady-state error, and friction caused it. You could raise kP until the arm shakes. Or you could just **tell** the motor what it weighs. That is feedforward, and it is the third time that you meet it: kS for friction, kV for speed, and now kG for gravity.

### Measuring it instead

Hand math needs the weight, and nobody has weighed your arm. There is a trick that needs no scale. Friction always works **against** the motion, and gravity always pulls **down**:

- To make the carriage just start to **rise**, the motor must beat both: kG + kS.
- To let it just start to **sink**, friction helps to hold it: kG - kS.

Say the carriage starts to rise at 0.35 volts and starts to sink at 0.15. Then:

```
kG = (0.35 + 0.15) / 2 = 0.25 volts
kS = (0.35 - 0.15) / 2 = 0.10 volts
```

The middle is gravity, and half of the gap is friction. In Section 35.9, you will write a command that does this, and in the simulator it finds both numbers to the hundredth of a volt.

> **Why volts so small?**
>
> A quarter of a volt out of 12 sounds like nothing. But the feedback sees only what is left over. Take away the big, steady pushes that you **know**, and the feedback has almost nothing to do, so it can be gentle. That is what a well-tuned mechanism looks like in a log: a feedforward that does the work, and a feedback close to zero.

> **Answer**
>
> The gears share half as much of the work, so the motor has to twist twice as hard: kG doubles, to 0.66 volts. The arm's top speed doubles too. It would be faster and "weaker," and the motor would run hotter while it holds. Gears always trade one for the other.

---

## 35.4 Getting There Smoothly

The elevator is at the bottom, and you want it at 0.80 meters. With the loop from Section 33.4, you would tell the motor "be at 0.80," now. What happens in the first loop?

The error is 0.80 meters. Our kP will be 60 volts per meter:

```
60 × 0.80 = 48 volts
```

There are only 12. So the motor gets **everything**, at once. The robot jumps, the chain or the rope gets a hard jerk, and the carriage arrives at full speed at the place where it was supposed to stop.

A driver would never do that. A driver speeds up, rolls, and slows down before the line. You already know the shape: it is the trapezoid from Chapter 32's paths. A **motion profile** is that shape for one motor. The goal is still 0.80 meters, but the motor is not chasing the goal. It chases a **setpoint**, a pretend carriage that starts where the real one is and travels perfectly to the goal. The real one is never more than a few millimeters behind it, so the feedback stays small.

In Chapter 15, you learned that a jump in the goal gives the D part a **kick**. A setpoint that moves smoothly never jumps, so there is no kick either.

### The math of a trapezoid

Our elevator may travel at 1.0 meter per second, and may gain 2.0 meters per second in each second. How long does 0.80 meters take?

1. **Speeding up:** 1.0 / 2.0 = 0.5 seconds. On average it goes half as fast as the top speed, so it covers 0.5 × 0.5 = 0.25 meters.
2. **Slowing down:** the same again. 0.5 seconds, 0.25 meters.
3. **In the middle:** 0.80 - 0.25 - 0.25 = 0.30 meters at full speed. 0.3 seconds.

Together: **1.3 seconds**. There is a shortcut, and it is worth remembering:

```
time = distance / top speed + top speed / acceleration
     = 0.80 / 1.0 + 1.0 / 2.0 = 1.3 seconds
```

It works as long as there is a middle. The two ramps need 0.50 meters. A shorter trip never reaches the top speed: it speeds up until halfway, and then slows down. The trapezoid has lost its flat top and is a **triangle**:

```
time = 2 × square root of (distance / acceleration)
```

For 0.30 meters: 2 × √(0.30 / 2.0) = 0.77 seconds.

> **Check yourself**
>
> The arm may turn at 0.5 rotations per second, and gain 1.5 rotations per second in each second. How long does it take from level to straight up? That is 90 degrees, or 0.25 rotations. Trapezoid or triangle? (Answer below.)

### How fast is too fast?

A profile can ask for anything. The motor cannot deliver anything. A Kraken spins at 100 rotations per second at most. Through the 9 to 1 gears and the drum, that is 100 / 9 × 0.14 = 1.56 meters per second, with nothing left over for lifting. We ask for 1.0, about two thirds of it. Stay below about 80 percent, or the real carriage falls behind its setpoint, and the feedback gets busy again.

The same number gives you a first **kV**, before SysId: 12 volts / 1.56 = **7.7 volts for each meter per second**. For the arm, 100 / 60 = 1.67 rotations per second, and 12 / 1.67 = **7.2 volts for each rotation per second**.

### Who works it out?

The Talon FX can. Phoenix 6 calls it **Motion Magic**. You give the motor controller the top speed and the acceleration once, with the other settings. After that, you only send the goal. It moves the setpoint a thousand times a second, all by itself, and adds kS, kV, kG, and the feedback:

```
volts = kG (× cosine, for an arm)     hold it up
      + kS in the direction of travel   beat the friction
      + kV × the setpoint's speed       keep moving
      + kP × (setpoint - position)      fix what is left
```

In WPILib, the same idea is a class called `ProfiledPIDController`. Our simulator will use it to play the part of the Talon FX.

> **Answer**
>
> The two ramps need 0.5 × 0.5 / 1.5 = 0.17 rotations, and the trip is 0.25, so there is a middle: a trapezoid. 0.25 / 0.5 + 0.5 / 1.5 = 0.5 + 0.33 = **0.83 seconds**.

---

## 35.5 One Shape for Two Machines

Time to write it. This is what you are going to build in the next four sections:

```text
Elevator (meters)          Arm (degrees)
        \                     /
         \    each one has   /
          v                 v
             PositionMotor              the goal, the fence, the alerts
                   |
              PositionIO                the interface
              /        \
 PositionIOTalonFX    PositionIOSim     a real Kraken, or a pretend one
                       /        \
             ElevatorIOSim    ArmIOSim  how each pretend machine moves
```

`Elevator` and `Arm` are subsystems, and they speak like people: meters, degrees, "go home." Everything below them speaks rotations and knows nothing about elevators.

You have seen this shape already. `Drive` **has** four `Module`s, and each `Module` has a `ModuleIO`. A subsystem that is built out of smaller objects is called **composition**, and the test is the word "has." An elevator has a motor. It is not a motor.

### The facts

Everything that is different between the two motors is a fact, and facts go in a record, like `ModuleConstants`. Create a package `subsystems.mechanism`, and in it `PositionConfig.java`:

```java
package frc.robot.subsystems.mechanism;

import frc.robot.util.MotorGains;
import java.util.Optional;

/**
 * Everything the code needs to know about one motor that goes to a place and holds it (Section 35.5).
 *
 * @param name the mechanism's name in logs and alerts, like "Elevator"
 * @param motorCanId the CAN ID of its Kraken
 * @param inverted true if positive volts moved it down (Section 35.13)
 * @param gearRatio motor turns for one turn of the mechanism
 * @param statorLimitAmps the most current its motor may use (Section 28.6)
 * @param gains friction, speed, and feedback, for one rotation of the mechanism
 * @param kG volts to hold it up against gravity (Section 35.3)
 * @param gravity whether that pull changes with the angle
 * @param motion how fast it may move, and how far
 * @param encoder its CANcoder, or empty if it has none
 */
public record PositionConfig(
    String name,
    int motorCanId,
    boolean inverted,
    double gearRatio,
    double statorLimitAmps,
    MotorGains gains,
    double kG,
    Gravity gravity,
    Motion motion,
    Optional<Encoder> encoder) {

    /** How gravity pulls on a mechanism (Section 35.3). */
    public enum Gravity {
        CONSTANT,   // an elevator: the same pull at every height
        COSINE;     // an arm: the full pull when level, none when straight up

        /** The volts that cancel gravity here. For an arm, 0 rotations must mean "level". */
        public double volts(double kG, double rotations) {
            return switch (this) {
                case CONSTANT -> kG;
                case COSINE -> kG * Math.cos(2.0 * Math.PI * rotations);
            };
        }
    }

    /**
     * The limits of a mechanism's travel, in rotations.
     *
     * @param cruiseSpeed the fastest it may go, per second
     * @param acceleration how quickly it may speed up and slow down, per second, per second
     * @param min the lowest place it may be sent to
     * @param max the highest place it may be sent to
     * @param tolerance closer to the goal than this counts as there
     */
    public record Motion(double cruiseSpeed, double acceleration, double min, double max, double tolerance) {}

    /**
     * A CANcoder that turns together with the mechanism.
     *
     * @param canId its CAN ID
     * @param inverted true if its reading fell as the mechanism went up
     * @param offsetRotations added to its reading, so that it reads 0 where it should
     */
    public record Encoder(int canId, boolean inverted, double offsetRotations) {}
}
```

Two things in here are new.

**An enum that does math.** Until now, your enums were lists of names. But an enum is a class, and it may have methods. `Gravity.COSINE.volts(0.33, 0.0)` asks *this* constant for its answer, and `this` is the constant that you asked. In Section 35.3, "an elevator and an arm feel gravity differently" was one sentence. Now it is one method, and nobody else has to know the formula.

**Records inside a record.** `Motion` and `Encoder` are declared inside `PositionConfig`, because they mean nothing without it. From outside, the full name is `PositionConfig.Motion`. This also keeps five numbers in a row with their five names together, instead of adding five more to a list that is already long.

And one old friend: `Optional<Encoder>` (Section 30.5). Our arm has a CANcoder on its joint. Our elevator has none. The type says so, and the compiler makes everybody think about it.

### The interface

`PositionIO.java`, in the same package:

```java
package frc.robot.subsystems.mechanism;

import org.littletonrobotics.junction.AutoLog;

/** One motor that moves something to a place and holds it there: an elevator, an arm, a wrist (Section 35.5). */
public interface PositionIO {

    /** Everything is in rotations of the mechanism itself, after the gears: the drum, or the arm's joint. */
    @AutoLog
    public static class PositionIOInputs {
        public boolean motorConnected = false;
        // True as well when there is no encoder to lose.
        public boolean encoderConnected = false;
        public double positionRotations = 0.0;
        public double velocityRotationsPerSecond = 0.0;
        // Where the motion profile says we should be right now, on the way to the goal (Section 35.4).
        public double profileRotations = 0.0;
        public double appliedVolts = 0.0;
        public double currentAmps = 0.0;
        public double temperatureCelsius = 0.0;
    }

    /** Read the motor and its encoder into {@code inputs}. */
    public default void updateInputs(PositionIOInputs inputs) {}

    /** Travel to this place along a motion profile, and hold there, until asked for something else. */
    public default void setGoal(double rotations) {}

    /** Plain volts. Positive should move the mechanism up. */
    public default void setVolts(double volts) {}

    /** Say where the mechanism is right now, without moving it. For motors that have no absolute encoder. */
    public default void resetPosition(double rotations) {}
}
```

It is `ModuleIO` for a single motor, plus one new input. `profileRotations` is where the setpoint is. In a log, you want three lines next to each other: the goal, the setpoint, and the real position. When a mechanism is late, they tell you why. If the position follows the setpoint, the profile is simply slow. If it does not, the gains are wrong, or something is stuck.

Build, and go on.

---

## 35.6 The Motor With a Goal, and the Elevator

### `PositionMotor`

This class owns an IO, the way `Module` does. It also remembers the **goal**, and it has three rules that both machines need:

1. **The fence.** A goal outside the travel is moved to the nearest end of it. `MathUtil.clamp` does the work.
2. **Holding is a job.** `hold()` sends the goal again, whatever it is. Except in Test mode: there, it rests. On a new robot, nobody has checked yet which way is up, and a loop that pushes the wrong way does not stop by itself.
3. **Enabling never makes anything jump.**

The third one needs a story. Your robot is disabled between autonomous and teleop, with the arm up. Nobody holds it, so it sinks to the bottom. A student reaches in to free a stuck game piece. Then somebody enables. If the goal is still "up," the arm goes up. Fast.

So while the robot is disabled, the goal **follows** the mechanism. When the robot is enabled, the goal is wherever the arm happens to be, and it holds still until somebody presses a button.

```java
package frc.robot.subsystems.mechanism;

import edu.wpi.first.math.MathUtil;
import edu.wpi.first.wpilibj.Alert;
import edu.wpi.first.wpilibj.Alert.AlertType;
import edu.wpi.first.wpilibj.DriverStation;
import org.littletonrobotics.junction.Logger;

/**
 * One motor that goes to a place and holds it: its IO, its logged inputs, its alerts, and its goal (Section 35.6).
 * A plain class, like Module. The elevator owns one, and so does the arm.
 */
public class PositionMotor {
    private final PositionIO io;
    private final PositionConfig config;
    private final PositionIOInputsAutoLogged inputs = new PositionIOInputsAutoLogged();

    private final Alert motorSilentAlert;
    private final Alert encoderSilentAlert;

    // Where it should be. It is remembered here, so that whoever holds the mechanism holds the same place.
    private double goalRotations = 0.0;
    private boolean started = false;

    public PositionMotor(PositionIO io, PositionConfig config) {
        this.io = io;
        this.config = config;
        motorSilentAlert = new Alert(
            config.name() + " motor (CAN " + config.motorCanId() + ") is not answering.", AlertType.kError);
        encoderSilentAlert = new Alert(config.name() + " CANcoder is not answering.", AlertType.kError);
    }

    /** Read the inputs, and keep the goal safe while disabled. The owner's periodic() calls this once per loop. */
    public void periodic() {
        io.updateInputs(inputs);
        Logger.processInputs(config.name(), inputs);
        motorSilentAlert.set(!inputs.motorConnected);
        encoderSilentAlert.set(!inputs.encoderConnected);

        // Disabled, it can sink or be pushed. Let the goal follow, so that enabling never makes it jump.
        if (DriverStation.isDisabled() || !started) {
            io.setVolts(0.0);
            goalRotations = inputs.positionRotations;
            started = true;
        }
        Logger.recordOutput(config.name() + "/GoalRotations", goalRotations);
        Logger.recordOutput(config.name() + "/AtGoal", isAtGoal());
    }

    /** Travel to this place and stay there. A goal outside the travel is moved to the nearest end of it. */
    public void setGoal(double rotations) {
        goalRotations = MathUtil.clamp(rotations, config.motion().min(), config.motion().max());
        io.setGoal(goalRotations);
    }

    /** Stay at the goal, wherever it is. In Test mode, rest: nobody has checked up and down yet (Section 35.13). */
    public void hold() {
        if (DriverStation.isTest()) {
            runVolts(0.0);
        } else {
            setGoal(goalRotations);
        }
    }

    /** Plain volts, for checks and measurements. The goal comes along, so that holding afterward holds here. */
    public void runVolts(double volts) {
        io.setVolts(volts);
        goalRotations = inputs.positionRotations;
    }

    /** Say where the mechanism is right now, without moving it. */
    public void resetPosition(double rotations) {
        io.resetPosition(rotations);
        goalRotations = rotations;
    }

    /** Where it is, in rotations of the mechanism. */
    public double getPosition() {
        return inputs.positionRotations;
    }

    /** How fast it is moving, in rotations of the mechanism per second. Up is positive. */
    public double getVelocity() {
        return inputs.velocityRotationsPerSecond;
    }

    /** Where it should be, in rotations of the mechanism. */
    public double getGoal() {
        return goalRotations;
    }

    /** Is it within the tolerance of this place? */
    public boolean isNear(double rotations) {
        return MathUtil.isNear(rotations, inputs.positionRotations, config.motion().tolerance());
    }

    /** Has it arrived? */
    public boolean isAtGoal() {
        return isNear(goalRotations);
    }

    /** Is the motor answering on the CAN bus? */
    public boolean isConnected() {
        return inputs.motorConnected;
    }

    /** The facts this motor was built from. */
    PositionConfig getConfig() {
        return config;
    }

    /** For tests: is the motor's "not answering" alert showing? */
    boolean isMotorSilentAlertOn() {
        return motorSilentAlert.get();
    }
}
```

### The elevator's numbers

Create a package `subsystems.elevator`, with `ElevatorConstants.java`:

```java
package frc.robot.subsystems.elevator;

import edu.wpi.first.math.system.plant.DCMotor;
import frc.robot.subsystems.mechanism.PositionConfig;
import frc.robot.subsystems.mechanism.PositionConfig.Gravity;
import frc.robot.subsystems.mechanism.PositionConfig.Motion;
import frc.robot.util.MotorGains;
import java.util.Optional;

/** Facts about the elevator (Chapter 35). EXAMPLE numbers for a pretend robot: yours come from your fact sheet. */
public final class ElevatorConstants {
    private ElevatorConstants() {}

    // One turn of the drum lifts the carriage by this much. Every conversion goes through this number.
    public static final double METERS_PER_ROTATION = 0.14;
    public static final double GEAR_RATIO = 9.0;
    public static final DCMotor MOTOR = DCMotor.getKrakenX60(1);

    // The carriage's height above its lowest place, where it rests on the hard stop.
    public static final double MAX_HEIGHT_METERS = 1.0;
    public static final double TOLERANCE_METERS = 0.01;
    public static final double CRUISE_METERS_PER_SECOND = 1.0;
    public static final double ACCELERATION_METERS_PER_SECOND_SQUARED = 2.0;

    // Volts to hold it up (Section 35.3), and the gains for one METER of height (Section 33.3).
    public static final double KG_VOLTS = 0.25;
    public static final MotorGains GAINS = new MotorGains(0.1, 7.7, 60.0, 0.0);

    // Homing (Section 35.6): press gently down, until it has not moved for this long.
    public static final double HOMING_VOLTS = -0.5;
    public static final double HOMING_STILL_SECONDS = 0.25;
    public static final double HOMING_STILL_METERS_PER_SECOND = 0.01;

    /** Everything above, in the motor's words: rotations of the drum. */
    public static final PositionConfig CONFIG = new PositionConfig(
        "Elevator",
        11,
        false,
        GEAR_RATIO,
        60.0,
        GAINS.perRotation(METERS_PER_ROTATION),
        KG_VOLTS,
        Gravity.CONSTANT,
        new Motion(
            CRUISE_METERS_PER_SECOND / METERS_PER_ROTATION,
            ACCELERATION_METERS_PER_SECOND_SQUARED / METERS_PER_ROTATION,
            0.0,
            MAX_HEIGHT_METERS / METERS_PER_ROTATION,
            TOLERANCE_METERS / METERS_PER_ROTATION),
        Optional.empty());   // no CANcoder: that is why it has to be homed
}
```

People think in meters, and the motor counts rotations of the drum. `METERS_PER_ROTATION` is the only bridge between the two. It stands in this file, and in `Elevator`, and nowhere else. `GAINS.perRotation(...)` is the method that you wrote in Section 33.3, and here it earns its living a second time.

The numbers come from the last two sections: kG is 0.25, kV is 7.7, and kS is 0.1. The kP of 60 volts per meter sounds huge, until you remember what it is for. One centimeter of error gives 0.6 volts.

### Where is the bottom?

Now a problem that the drive did not have. Switch the robot on, with the carriage halfway up. What height does the motor report?

**Zero.** A motor's own encoder counts turns, and it starts to count when it gets power. It has no idea where it started. The steering has CANcoders for this. Our elevator does not, and a CANcoder on the drum would not help much: the drum turns seven times on the way up, and a CANcoder only knows where it is within **one** turn.

So the elevator has to find out. It does what you would do in a dark room: it moves gently in one direction until it touches something. Press down with half a volt. When nothing has moved for a quarter of a second, that is the bottom, so call it zero. This is **homing**.

Until that is done, the height is a guess, and an elevator with a wrong height is dangerous. It might believe that it has 60 centimeters left when it has 10. So `Elevator` refuses to go anywhere until it is **homed**:

```java
package frc.robot.subsystems.elevator;

import edu.wpi.first.wpilibj.Alert;
import edu.wpi.first.wpilibj.Alert.AlertType;
import edu.wpi.first.wpilibj.Timer;
import edu.wpi.first.wpilibj2.command.Command;
import edu.wpi.first.wpilibj2.command.SubsystemBase;
import frc.robot.subsystems.mechanism.PositionIO;
import frc.robot.subsystems.mechanism.PositionMotor;
import org.littletonrobotics.junction.Logger;

/** The elevator, in meters above its lowest place (Section 35.6). */
public class Elevator extends SubsystemBase {
    private final PositionMotor motor;
    private final Alert notHomedAlert =
        new Alert("The elevator does not know its height. Home it before you use it.", AlertType.kWarning);

    // False until it has touched the bottom: until then, its height is only a guess.
    private boolean homed = false;
    private final Timer stillTimer = new Timer();

    public Elevator(PositionIO io) {
        motor = new PositionMotor(io, ElevatorConstants.CONFIG);
        setDefaultCommand(run(this::hold).withName("Hold Height"));
    }

    @Override
    public void periodic() {
        motor.periodic();
        if (!motor.isConnected()) {
            homed = false;   // it may have lost power, and a motor that restarts begins at zero again
        }
        notHomedAlert.set(!homed);
        Logger.recordOutput("Elevator/Homed", homed);
        Logger.recordOutput("Elevator/HeightMeters", getHeightMeters());
        Logger.recordOutput("Elevator/GoalMeters", getGoalMeters());
    }

    /** Travel to this height, and stay there. Does nothing until the elevator is homed. */
    public void setGoalMeters(double meters) {
        if (homed) {
            motor.setGoal(meters / ElevatorConstants.METERS_PER_ROTATION);
        }
    }

    /** Stay at the goal. An elevator that does not know its height gets no volts. */
    private void hold() {
        if (homed) {
            motor.hold();
        } else {
            motor.runVolts(0.0);
        }
    }

    /** Find the bottom: press gently down until nothing moves, and call that place zero. */
    public Command home() {
        return startRun(stillTimer::restart, () -> {
                motor.runVolts(ElevatorConstants.HOMING_VOLTS);
                if (Math.abs(getMetersPerSecond()) > ElevatorConstants.HOMING_STILL_METERS_PER_SECOND) {
                    stillTimer.restart();
                }
            })
            .until(() -> stillTimer.hasElapsed(ElevatorConstants.HOMING_STILL_SECONDS))
            .andThen(runOnce(() -> {
                motor.resetPosition(0.0);
                homed = true;
                System.out.println("Elevator homed");
            }))
            .withName("Home Elevator");
    }

    /** For Test mode: plain volts while it runs, to see which way is up. */
    public Command nudge(double volts) {
        return run(() -> motor.runVolts(volts)).withName("Nudge Elevator");
    }

    /** How high the carriage is above its lowest place. Believe it only if {@link #isHomed()}. */
    public double getHeightMeters() {
        return motor.getPosition() * ElevatorConstants.METERS_PER_ROTATION;
    }

    /** Where the carriage should be. */
    public double getGoalMeters() {
        return motor.getGoal() * ElevatorConstants.METERS_PER_ROTATION;
    }

    /** Is the carriage at this height, within the tolerance? */
    public boolean isNear(double meters) {
        return motor.isNear(meters / ElevatorConstants.METERS_PER_ROTATION);
    }

    /** Has it touched the bottom since it was switched on? */
    public boolean isHomed() {
        return homed;
    }

    private double getMetersPerSecond() {
        return motor.getVelocity() * ElevatorConstants.METERS_PER_ROTATION;
    }
}
```

Look at a few places:

- **`startRun`** runs its first part once and its second part in every loop. The timer restarts whenever the carriage still moves, so `hasElapsed` means "still for this long," not "running for this long."
- **`periodic()`** throws the homing away if the motor goes silent. A motor that lost power for a moment starts to count from zero again, wherever it is. Better to ask for a new homing than to trust an old one.
- **The default command** is not "do nothing." It is **Hold Height**. When the last command ends, the elevator stays where that command wanted it.
- **Nobody outside sees the motor.** `Elevator` talks about meters, and `PositionMotor` is private.

> **Half a volt is not nothing**
>
> Through these gears, 0.5 volts still press with about 120 Newtons, like a 12-kilogram weight, on top of the weight of the carriage. It will not hurt a hard stop. It will hurt a finger. Homing is a movement like any other, and Section 35.13's rules hold for it.

> **Other ways to find zero**
>
> Many teams put a switch or a magnet sensor at the bottom, so that the elevator does not have to press against anything. Some start every match with the elevator pushed down by hand, and trust it. Both work, until the day somebody forgets. If your elevator has a sensor, `home()` is the only method that changes.

---

## 35.7 The Arm, and a Real Kraken

### The arm

A new package, `subsystems.arm`. The constants first:

```java
package frc.robot.subsystems.arm;

import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.math.system.plant.DCMotor;
import frc.robot.subsystems.mechanism.PositionConfig;
import frc.robot.subsystems.mechanism.PositionConfig.Encoder;
import frc.robot.subsystems.mechanism.PositionConfig.Gravity;
import frc.robot.subsystems.mechanism.PositionConfig.Motion;
import frc.robot.util.MotorGains;
import java.util.Optional;

/** Facts about the arm (Chapter 35). EXAMPLE numbers for a pretend robot: yours come from your fact sheet. */
public final class ArmConstants {
    private ArmConstants() {}

    public static final double GEAR_RATIO = 60.0;
    public static final DCMotor MOTOR = DCMotor.getKrakenX60(1);
    // From the joint to the far end of the intake.
    public static final double LENGTH_METERS = 0.60;

    // 0 is level, pointing out of the front of the robot. Up is positive.
    public static final Rotation2d MIN_ANGLE = Rotation2d.fromDegrees(-25.0);
    public static final Rotation2d MAX_ANGLE = Rotation2d.fromDegrees(95.0);
    private static final double TOLERANCE_ROTATIONS = 1.5 / 360.0;
    private static final double CRUISE_ROTATIONS_PER_SECOND = 0.5;
    private static final double ACCELERATION_ROTATIONS_PER_SECOND_SQUARED = 1.5;

    // Volts to hold it LEVEL (Section 35.3), and the gains for one rotation of the arm.
    public static final double KG_VOLTS = 0.33;
    public static final MotorGains GAINS = new MotorGains(0.15, 7.2, 100.0, 0.0);

    public static final PositionConfig CONFIG = new PositionConfig(
        "Arm",
        12,
        false,
        GEAR_RATIO,
        40.0,
        GAINS,
        KG_VOLTS,
        Gravity.COSINE,
        new Motion(
            CRUISE_ROTATIONS_PER_SECOND,
            ACCELERATION_ROTATIONS_PER_SECOND_SQUARED,
            MIN_ANGLE.getRotations(),
            MAX_ANGLE.getRotations(),
            TOLERANCE_ROTATIONS),
        Optional.of(new Encoder(12, false, 0.0)));   // the offset is not measured yet (Section 35.13)
}
```

And the subsystem:

```java
package frc.robot.subsystems.arm;

import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.wpilibj2.command.Command;
import edu.wpi.first.wpilibj2.command.SubsystemBase;
import frc.robot.subsystems.mechanism.PositionIO;
import frc.robot.subsystems.mechanism.PositionMotor;
import org.littletonrobotics.junction.Logger;

/** The arm on the elevator's carriage: 0 is level, 90 degrees is straight up (Section 35.7). */
public class Arm extends SubsystemBase {
    private final PositionMotor motor;

    public Arm(PositionIO io) {
        motor = new PositionMotor(io, ArmConstants.CONFIG);
        setDefaultCommand(run(motor::hold).withName("Hold Angle"));
    }

    @Override
    public void periodic() {
        motor.periodic();
        Logger.recordOutput("Arm/AngleDegrees", getAngle().getDegrees());
        Logger.recordOutput("Arm/GoalDegrees", getGoal().getDegrees());
    }

    /** Swing to this angle, and stay there. */
    public void setGoal(Rotation2d angle) {
        motor.setGoal(angle.getRotations());
    }

    /** For Test mode: plain volts while it runs, to see which way is up. */
    public Command nudge(double volts) {
        return run(() -> motor.runVolts(volts)).withName("Nudge Arm");
    }

    /** Where the arm points. */
    public Rotation2d getAngle() {
        return Rotation2d.fromRotations(motor.getPosition());
    }

    /** Where the arm should point. */
    public Rotation2d getGoal() {
        return Rotation2d.fromRotations(motor.getGoal());
    }

    /** Does the arm point this way, within the tolerance? */
    public boolean isNear(Rotation2d angle) {
        return motor.isNear(angle.getRotations());
    }
}
```

That is all of it. No homing, because the arm has a CANcoder on its joint, and the joint never turns more than once around. It knows its angle from the first moment. And everything that could go wrong with a motor and a goal has already been solved in `PositionMotor`.

This is what you get for finding the right shape first: the second mechanism costs one page. A wrist would cost another one.

### The real motor

`PositionIOTalonFX` serves both of them. Create it in `subsystems.mechanism`:

```java
package frc.robot.subsystems.mechanism;

import com.ctre.phoenix6.BaseStatusSignal;
import com.ctre.phoenix6.StatusCode;
import com.ctre.phoenix6.StatusSignal;
import com.ctre.phoenix6.configs.CANcoderConfiguration;
import com.ctre.phoenix6.configs.TalonFXConfiguration;
import com.ctre.phoenix6.controls.MotionMagicVoltage;
import com.ctre.phoenix6.controls.VoltageOut;
import com.ctre.phoenix6.hardware.CANcoder;
import com.ctre.phoenix6.hardware.TalonFX;
import com.ctre.phoenix6.signals.FeedbackSensorSourceValue;
import com.ctre.phoenix6.signals.GravityTypeValue;
import com.ctre.phoenix6.signals.InvertedValue;
import com.ctre.phoenix6.signals.NeutralModeValue;
import com.ctre.phoenix6.signals.SensorDirectionValue;
import edu.wpi.first.math.filter.Debouncer;
import edu.wpi.first.math.filter.Debouncer.DebounceType;
import edu.wpi.first.units.measure.Angle;
import edu.wpi.first.units.measure.AngularVelocity;
import edu.wpi.first.units.measure.Current;
import edu.wpi.first.units.measure.Temperature;
import edu.wpi.first.units.measure.Voltage;
import frc.robot.util.PhoenixUtil;
import java.util.Optional;

/** A real Kraken that goes to a place and holds it, with or without a CANcoder (Section 35.7). */
public class PositionIOTalonFX implements PositionIO {
    private final TalonFX motor;
    // Empty when the mechanism has no CANcoder: then the motor's own encoder does the counting.
    private final Optional<StatusSignal<Angle>> encoderPosition;

    private final MotionMagicVoltage goalRequest = new MotionMagicVoltage(0.0);
    private final VoltageOut voltsRequest = new VoltageOut(0.0);

    private final StatusSignal<Angle> position;
    private final StatusSignal<AngularVelocity> velocity;
    private final StatusSignal<Double> profile;
    private final StatusSignal<Voltage> volts;
    private final StatusSignal<Current> current;
    private final StatusSignal<Temperature> temperature;

    // Half a second of silence is a lost device (Section 28.7).
    private final Debouncer motorConnectedDebouncer = new Debouncer(0.5, DebounceType.kFalling);
    private final Debouncer encoderConnectedDebouncer = new Debouncer(0.5, DebounceType.kFalling);

    public PositionIOTalonFX(PositionConfig config) {
        motor = new TalonFX(config.motorCanId());

        TalonFXConfiguration motorConfig = new TalonFXConfiguration();
        motorConfig.MotorOutput.Inverted =
            config.inverted() ? InvertedValue.Clockwise_Positive : InvertedValue.CounterClockwise_Positive;
        motorConfig.MotorOutput.NeutralMode = NeutralModeValue.Brake;
        motorConfig.CurrentLimits.StatorCurrentLimit = config.statorLimitAmps();
        motorConfig.CurrentLimits.StatorCurrentLimitEnable = true;

        // Gravity, friction, and speed, and then feedback for whatever is left (Section 35.3).
        motorConfig.Slot0.kG = config.kG();
        motorConfig.Slot0.GravityType = switch (config.gravity()) {
            case CONSTANT -> GravityTypeValue.Elevator_Static;
            case COSINE -> GravityTypeValue.Arm_Cosine;
        };
        motorConfig.Slot0.kS = config.gains().kS();
        motorConfig.Slot0.kV = config.gains().kV();
        motorConfig.Slot0.kP = config.gains().kP();
        motorConfig.Slot0.kD = config.gains().kD();

        // The motion profile, which the Talon FX works out by itself (Section 35.4).
        motorConfig.MotionMagic.MotionMagicCruiseVelocity = config.motion().cruiseSpeed();
        motorConfig.MotionMagic.MotionMagicAcceleration = config.motion().acceleration();

        // The fence at the top, inside the motor controller: it holds even if our code is wrong.
        motorConfig.SoftwareLimitSwitch.ForwardSoftLimitThreshold = config.motion().max();
        motorConfig.SoftwareLimitSwitch.ForwardSoftLimitEnable = true;

        if (config.encoder().isPresent()) {
            PositionConfig.Encoder encoderFacts = config.encoder().orElseThrow();
            CANcoder encoder = new CANcoder(encoderFacts.canId());
            CANcoderConfiguration encoderConfig = new CANcoderConfiguration();
            encoderConfig.MagnetSensor.SensorDirection = encoderFacts.inverted()
                ? SensorDirectionValue.Clockwise_Positive
                : SensorDirectionValue.CounterClockwise_Positive;
            encoderConfig.MagnetSensor.MagnetOffset = encoderFacts.offsetRotations();
            PhoenixUtil.applyWithRetries(
                () -> encoder.getConfigurator().apply(encoderConfig, PhoenixUtil.CONFIG_TIMEOUT_SECONDS),
                config.name() + " CANcoder (CAN " + encoderFacts.canId() + ")");
            encoderPosition = Optional.of(encoder.getAbsolutePosition());

            // Follow the CANcoder, like the steering (Section 33.4). It turns once per turn of the mechanism.
            motorConfig.Feedback.FeedbackSensorSource = FeedbackSensorSourceValue.RemoteCANcoder;
            motorConfig.Feedback.FeedbackRemoteSensorID = encoderFacts.canId();
            motorConfig.Feedback.RotorToSensorRatio = config.gearRatio();
            motorConfig.Feedback.SensorToMechanismRatio = 1.0;
            // It always knows where it is, so it can have a fence at the bottom too.
            motorConfig.SoftwareLimitSwitch.ReverseSoftLimitThreshold = config.motion().min();
            motorConfig.SoftwareLimitSwitch.ReverseSoftLimitEnable = true;
        } else {
            encoderPosition = Optional.empty();
            motorConfig.Feedback.SensorToMechanismRatio = config.gearRatio();
        }
        PhoenixUtil.applyWithRetries(
            () -> motor.getConfigurator().apply(motorConfig, PhoenixUtil.CONFIG_TIMEOUT_SECONDS),
            config.name() + " motor (CAN " + config.motorCanId() + ")");

        position = motor.getPosition();
        velocity = motor.getVelocity();
        profile = motor.getClosedLoopReference();
        volts = motor.getMotorVoltage();
        current = motor.getStatorCurrent();
        temperature = motor.getDeviceTemp();
    }

    @Override
    public void updateInputs(PositionIOInputs inputs) {
        StatusCode motorStatus = BaseStatusSignal.refreshAll(position, velocity, profile, volts, current, temperature);
        inputs.motorConnected = motorConnectedDebouncer.calculate(motorStatus.isOK());
        inputs.positionRotations = position.getValueAsDouble();
        inputs.velocityRotationsPerSecond = velocity.getValueAsDouble();
        inputs.profileRotations = profile.getValueAsDouble();
        inputs.appliedVolts = volts.getValueAsDouble();
        inputs.currentAmps = current.getValueAsDouble();
        inputs.temperatureCelsius = temperature.getValueAsDouble();

        // No encoder, nothing to lose: map runs only if there is one (Section 30.5).
        boolean encoderAnswers = encoderPosition.map(signal -> signal.refresh().getStatus().isOK()).orElse(true);
        inputs.encoderConnected = encoderConnectedDebouncer.calculate(encoderAnswers);
    }

    @Override
    public void setGoal(double rotations) {
        motor.setControl(goalRequest.withPosition(rotations));
    }

    @Override
    public void setVolts(double volts) {
        motor.setControl(voltsRequest.withOutput(volts));
    }

    @Override
    public void resetPosition(double rotations) {
        motor.setPosition(rotations);
    }
}
```

Most of this is `ModuleIOTalonFX` with the drive part taken out. Here is what is new:

- **`Slot0.kG` and `GravityType`.** The Talon FX knows both kinds of gravity. `Elevator_Static` adds kG all the time. `Arm_Cosine` multiplies it by the cosine of the position. The device believes that position 0 is level, so our numbers must make that true.
- **`MotionMagicVoltage`**, with a cruise speed and an acceleration in rotations. `getClosedLoopReference()` tells us where the setpoint is, for the log.
- **Software limits.** This is a second fence, inside the motor controller. The clamp in `PositionMotor` guards against a wrong goal. This one also guards against a wrong **everything**: even with plain volts, the motor stops at the end of its travel. The elevator has a fence only at the top. At the bottom, it has to be able to press against the stop, or it could never find it.
- **An `Optional` with two endings.** With a CANcoder, the motor follows it, like the steering in Section 33.4. Without one, it counts its own turns and divides them by the gear ratio.

> **`map` and `orElse` on one line**
>
> `encoderPosition.map(signal -> ...).orElse(true)` means: if there is a signal, ask it whether it is healthy. If there is none, the answer is `true`, because a sensor that does not exist cannot be broken.

> **Have we tried this class?**
>
> Not on a real motor. But Phoenix 6 comes with a simulated Talon FX that runs the same kind of control loop as the device. We gave this class to it, with a pretend carriage on the other end. All settings were accepted, the 0.80 meters took 1.3 seconds, and the motor held the carriage with 0.25 volts, which is our kG. The arm worked too. That tells us the settings mean what we think they mean. It says nothing about your robot's wiring, weight, or directions.

Build. Nothing runs yet, but it all has to compile. Then commit: `Ch35: Position motors, the elevator, and the arm`.

---

## 35.8 Pretend Machines With Real Weight

In Chapter 33, your pretend wheels had friction. Now you need a pretend elevator that **falls**. If the simulator has no gravity, a kG of zero passes every test, and the first time you learn that you forgot it is when the real carriage comes down.

WPILib has the physics ready: `ElevatorSim` and `SingleJointedArmSim`. You tell them the motor, the gears, the weight, and the length. Then you give them volts, let a little time pass, and ask where the machine is.

But a pretend IO has to do more than physics. It also has to do what the Talon FX does: run the profile, work out the volts, take friction into account, and know that an encoder starts at zero. That part is long, and it is **exactly the same** for the elevator and the arm. Only the physics is different.

You could write it twice. You know how that ends: somebody fixes a bug in one of them.

### New Java: a class that is unfinished on purpose

What we want to write is this: "Here is everything a pretend motor does. There is one step I cannot do, because I do not know which machine it is. Whoever extends me has to fill that in."

Here is that sentence as a toy:

```java
public abstract class Lunch {
    /** The part that is always the same. */
    public final void eat() {
        System.out.println("Wash your hands");
        prepare();
        System.out.println("Clean up");
    }

    /** The part that is different. */
    protected abstract void prepare();
}

public class Sandwich extends Lunch {
    @Override
    protected void prepare() {
        System.out.println("Put cheese between two slices of bread");
    }
}
```

- **`abstract` on a method** means: it has a name and a shape, but no body. There is a semicolon where the braces would be.
- **`abstract` on the class** means: this class has holes in it, so nobody can make one with `new Lunch()`. You met one in Chapter 20: `SubsystemBase`. Now you are writing one.
- **`extends Lunch`** gets everything that is finished, and has to fill in every hole. If it forgets one, the compiler says so.
- **`protected`** (Section 20.4) is between `private` and `public`: my own package and my child classes may use it. Nobody else needs to call `prepare()`.
- **`final` on a method** means that no child may replace it. Whatever you have for lunch, you wash your hands.

And look at who calls whom. `new Sandwich().eat()` runs the code in `Lunch`, and `Lunch` calls `prepare()`, which is in `Sandwich`. The parent calls the child. That feels backward the first time. It is the same idea as a command: the scheduler does not know your command, but it knows that there is an `execute()` to call.

> **An interface or an abstract class?**
>
> An **interface** is a promise: "I can do these things." It is what we want between `PositionMotor` and its IO, where the two sides should know as little as possible about each other. An **abstract class** is a half-finished machine: it brings fields and working code. Use it when several classes would otherwise contain the same code. A class can keep many promises, but it can extend only **one** parent, so do not spend that on something an interface could do.

> **"Is a" and "has a"**
>
> An `ElevatorIOSim` **is a** pretend position motor, so it extends. An `Elevator` **has a** position motor, so it keeps one in a field. If you are not sure, choose "has a." It is easier to change later.

### The part that is always the same

`PositionIOSim.java`, in `subsystems.mechanism`:

```java
package frc.robot.subsystems.mechanism;

import edu.wpi.first.math.MathUtil;
import edu.wpi.first.math.controller.ProfiledPIDController;
import edu.wpi.first.math.trajectory.TrapezoidProfile;

/**
 * A pretend motor that goes to a place and holds it (Section 35.8). This class is the part that every
 * mechanism shares: what the Talon FX does. Each child class adds the part that is different: how its machine moves.
 */
public abstract class PositionIOSim implements PositionIO {
    // Like ModuleIOSim: 20 small steps per robot loop, because a real Talon FX runs 1000 times a second (Section 33.4).
    private static final int STEPS_PER_LOOP = 20;
    private static final double STEP_SECONDS = 0.02 / STEPS_PER_LOOP;
    private static final double MAX_VOLTS = 12.0;
    // Slower than this counts as standing still, where friction can hold it.
    private static final double STOPPED_ROTATIONS_PER_SECOND = 0.001;
    private static final double ROOM_TEMPERATURE_CELSIUS = 22.0;

    private final PositionConfig config;
    private final double frictionVolts;
    // Motion Magic's twin in WPILib: a trapezoid profile, and a PID controller that chases it.
    private final ProfiledPIDController loop;

    private boolean holdsGoal = false;
    private double volts = 0.0;
    // What the pretend encoder leaves out. It knows how far it has turned, and not where it started.
    private double zeroRotations = 0.0;

    protected PositionIOSim(PositionConfig config, double frictionVolts) {
        this.config = config;
        this.frictionVolts = frictionVolts;
        loop = new ProfiledPIDController(
            config.gains().kP(), 0.0, config.gains().kD(),
            new TrapezoidProfile.Constraints(config.motion().cruiseSpeed(), config.motion().acceleration()),
            STEP_SECONDS);
    }

    /** Move the pretend machine for a moment, with these volts on its motor. */
    protected abstract void step(double volts, double seconds);

    /** Where the pretend machine really is, in rotations. */
    protected abstract double trueRotations();

    /** How fast the pretend machine really moves, in rotations per second. */
    protected abstract double trueRotationsPerSecond();

    /** The volts that would really cancel gravity right here. The answer key for kG (Section 35.3). */
    protected abstract double trueGravityVolts();

    /** The current that the pretend motor draws. */
    protected abstract double currentAmps();

    @Override
    public final void updateInputs(PositionIOInputs inputs) {
        for (int i = 0; i < STEPS_PER_LOOP; i++) {
            if (holdsGoal) {
                volts = MathUtil.clamp(loopVolts(), -MAX_VOLTS, MAX_VOLTS);
            }
            step(afterFriction(volts), STEP_SECONDS);
        }

        inputs.motorConnected = true;
        inputs.encoderConnected = true;
        inputs.positionRotations = measuredRotations();
        inputs.velocityRotationsPerSecond = trueRotationsPerSecond();
        inputs.profileRotations = holdsGoal ? loop.getSetpoint().position : measuredRotations();
        inputs.appliedVolts = volts;
        inputs.currentAmps = Math.abs(currentAmps());
        inputs.temperatureCelsius = ROOM_TEMPERATURE_CELSIUS;
    }

    @Override
    public final void setGoal(double rotations) {
        if (!holdsGoal) {
            loop.reset(measuredRotations(), trueRotationsPerSecond());   // start the profile from here
            holdsGoal = true;
        }
        loop.setGoal(rotations);
    }

    @Override
    public final void setVolts(double volts) {
        holdsGoal = false;
        this.volts = MathUtil.clamp(volts, -MAX_VOLTS, MAX_VOLTS);
    }

    @Override
    public final void resetPosition(double rotations) {
        zeroRotations = trueRotations() - rotations;
        holdsGoal = false;
    }

    /** What the motor controller works out: feedback, then friction and speed, then gravity (Section 35.3). */
    private double loopVolts() {
        double feedback = loop.calculate(measuredRotations());   // also moves the profile on by one step
        return feedback
            + config.gains().feedforwardVolts(loop.getSetpoint().velocity)
            + config.gravity().volts(config.kG(), measuredRotations());
    }

    private double measuredRotations() {
        return trueRotations() - zeroRotations;
    }

    /** Friction takes its share of whatever is left after gravity. It holds a stopped machine in place. */
    private double afterFriction(double volts) {
        double push = volts - trueGravityVolts();
        double friction = Math.abs(trueRotationsPerSecond()) < STOPPED_ROTATIONS_PER_SECOND
            ? MathUtil.clamp(push, -frictionVolts, frictionVolts)
            : Math.copySign(frictionVolts, trueRotationsPerSecond());
        return volts - friction;
    }
}
```

Read `updateInputs` first. Twenty times per robot loop, it works out the volts, and then calls `step(...)`, the hole that a child fills in. Then it writes down what a real motor would report.

Two pieces deserve a second look:

- **`afterFriction`** first takes gravity out of the volts. What is left is the push that friction can fight. If the machine stands still and the push is smaller than the friction, friction eats all of it, and nothing moves. That is why an elevator with a bit too few volts does not fall at once. It is also what Section 35.3's measurement needs.
- **`zeroRotations`** is what a real encoder does not know. The pretend machine has a true position, and the program is told a different one. In Chapter 34, you did the same for the robot's pose. A simulator that tells your code the truth cannot test homing.

### The parts that are different

`ElevatorIOSim.java`, in `subsystems.elevator`:

```java
package frc.robot.subsystems.elevator;

import edu.wpi.first.wpilibj.simulation.ElevatorSim;
import frc.robot.subsystems.mechanism.PositionIOSim;

/** The pretend elevator: a carriage on a drum, pulled down by gravity (Section 35.8). */
public class ElevatorIOSim extends PositionIOSim {
    // THE ANSWER KEY (Section 35.3): what the pretend carriage weighs, with the arm on it, and its friction.
    static final double CARRIAGE_KILOGRAMS = 6.0;
    static final double FRICTION_VOLTS = 0.1;
    private static final double GRAVITY = 9.8;
    private static final double DRUM_RADIUS_METERS = ElevatorConstants.METERS_PER_ROTATION / (2.0 * Math.PI);

    private final ElevatorSim sim;

    /** @param startMeters how high the carriage really is when the robot is switched on */
    public ElevatorIOSim(double startMeters) {
        super(ElevatorConstants.CONFIG, FRICTION_VOLTS);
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

    @Override
    protected void step(double volts, double seconds) {
        sim.setInputVoltage(volts);
        sim.update(seconds);
    }

    @Override
    protected double trueRotations() {
        return sim.getPositionMeters() / ElevatorConstants.METERS_PER_ROTATION;
    }

    @Override
    protected double trueRotationsPerSecond() {
        return sim.getVelocityMetersPerSecond() / ElevatorConstants.METERS_PER_ROTATION;
    }

    @Override
    protected double trueGravityVolts() {
        double drumTorque = CARRIAGE_KILOGRAMS * GRAVITY * DRUM_RADIUS_METERS;
        return ElevatorConstants.MOTOR.getVoltage(drumTorque / ElevatorConstants.GEAR_RATIO, 0.0);
    }

    @Override
    protected double currentAmps() {
        return sim.getCurrentDrawAmps();
    }

    /** For tests: how high the carriage really is, whatever the motor believes. */
    double getTrueMeters() {
        return sim.getPositionMeters();
    }
}
```

`super(...)` calls the parent's constructor, and it has to come first. The parent gets its fields before the child does.

> **A trap with parents and children**
>
> Why is `resetPosition(0.0)` in the child's constructor? Every elevator needs it. Why not call it in the parent?
>
> Because the parent's constructor runs **first**. At that moment, `sim` does not exist yet. `resetPosition` asks `trueRotations()`, that runs in the child, and `sim` is `null`: a `NullPointerException`, from a line that looks perfectly fine. The rule: **a parent's constructor should never call a method that a child fills in.**

And `ArmIOSim.java`, in `subsystems.arm`:

```java
package frc.robot.subsystems.arm;

import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.math.util.Units;
import edu.wpi.first.wpilibj.simulation.SingleJointedArmSim;
import frc.robot.subsystems.mechanism.PositionIOSim;

/** The pretend arm: a stick on a joint, pulled down by gravity (Section 35.8). */
public class ArmIOSim extends PositionIOSim {
    // THE ANSWER KEY (Section 35.3): what the pretend arm weighs, with the intake on it, and its friction.
    static final double ARM_KILOGRAMS = 4.0;
    static final double FRICTION_VOLTS = 0.15;
    private static final double GRAVITY = 9.8;

    private final SingleJointedArmSim sim;

    /** @param start where the arm points when the robot is switched on */
    public ArmIOSim(Rotation2d start) {
        super(ArmConstants.CONFIG, FRICTION_VOLTS);
        sim = new SingleJointedArmSim(
            ArmConstants.MOTOR,
            ArmConstants.GEAR_RATIO,
            SingleJointedArmSim.estimateMOI(ArmConstants.LENGTH_METERS, ARM_KILOGRAMS),
            ArmConstants.LENGTH_METERS,
            ArmConstants.MIN_ANGLE.getRadians(),
            ArmConstants.MAX_ANGLE.getRadians(),
            true,
            start.getRadians());
        // No resetPosition here: a CANcoder knows where it is from the first moment.
    }

    @Override
    protected void step(double volts, double seconds) {
        sim.setInputVoltage(volts);
        sim.update(seconds);
    }

    @Override
    protected double trueRotations() {
        return Units.radiansToRotations(sim.getAngleRads());
    }

    @Override
    protected double trueRotationsPerSecond() {
        return Units.radiansToRotations(sim.getVelocityRadPerSec());
    }

    @Override
    protected double trueGravityVolts() {
        // The weight pulls at the middle of the stick, and less the more upright it is.
        double jointTorque =
            ARM_KILOGRAMS * GRAVITY * ArmConstants.LENGTH_METERS / 2.0 * Math.cos(sim.getAngleRads());
        return ArmConstants.MOTOR.getVoltage(jointTorque / ArmConstants.GEAR_RATIO, 0.0);
    }

    @Override
    protected double currentAmps() {
        return sim.getCurrentDrawAmps();
    }
}
```

The two children are about sixty lines each, and they hold only what makes an arm an arm. `trueGravityVolts` is the hand math of Section 35.3, written as code. It is the **answer key**: the simulator knows what the machine really weighs, and your constants only claim to.

Build, and type in `FakePositionIO`, `PositionMotorTest`, `ElevatorTest`, and `ArmTest` from Section 35.14 now. You should have **83** green tests. Commit: `Ch35: Pretend elevator and arm with real weight`.

---

## 35.9 Let the Robot Weigh Itself

Section 35.3 had a trick: slowly add volts until the carriage rises, then slowly take them away until it sinks. A person can do that with a slider and a notebook. A command does it better, and it does not get bored.

It is a small state machine, and you know those from Chapter 22:

| Phase | What it does | Ends when |
|---|---|---|
| `RISING` | Adds 0.1 volts every second | It moves up. Write down the volts |
| `SINKING` | Takes away 0.1 volts every second | It moves down. Work out the answer |
| `DONE` | Nothing | |
| `STUCK` | Nothing: 2 volts, and still no movement | |

`STUCK` matters. If the motor is unplugged, or a strap is still on the carriage, the test must not add volts forever.

`MeasureGravity.java`, in `subsystems.mechanism`:

```java
package frc.robot.subsystems.mechanism;

import edu.wpi.first.wpilibj2.command.Command;
import edu.wpi.first.wpilibj2.command.Subsystem;
import org.littletonrobotics.junction.Logger;

/** Measures kG and kS: add volts until the mechanism rises, then take them away until it sinks (Section 35.9). */
public class MeasureGravity extends Command {
    private static final double LOOP_SECONDS = 0.02;
    private static final double VOLTS_PER_SECOND = 0.1;
    // Moving faster than this, in rotations per second, is really moving.
    private static final double MOVING = 0.02;
    // Still not moving at this many volts? Then something is wrong, so stop.
    private static final double MAX_VOLTS = 2.0;

    private enum Phase { RISING, SINKING, DONE, STUCK }

    /** What the test found, in volts. */
    record Result(double kG, double kS) {}

    private final PositionMotor motor;
    private Phase phase = Phase.RISING;
    private double volts;
    private double risingVolts;
    private Result result = new Result(0.0, 0.0);

    /**
     * @param motor the motor to test
     * @param owner the subsystem that it belongs to
     */
    public MeasureGravity(PositionMotor motor, Subsystem owner) {
        this.motor = motor;
        addRequirements(owner);
    }

    @Override
    public void initialize() {
        phase = Phase.RISING;
        volts = 0.0;
    }

    @Override
    public void execute() {
        phase = switch (phase) {
            case RISING -> {
                if (motor.getVelocity() > MOVING) {
                    risingVolts = withoutSpeed(volts);
                    yield Phase.SINKING;
                }
                yield volts > MAX_VOLTS ? Phase.STUCK : Phase.RISING;
            }
            case SINKING -> {
                if (motor.getVelocity() < -MOVING) {
                    result = solve(risingVolts, withoutSpeed(volts), pull());
                    yield Phase.DONE;
                }
                yield volts < -MAX_VOLTS ? Phase.STUCK : Phase.SINKING;
            }
            case DONE, STUCK -> phase;
        };
        volts += (phase == Phase.RISING ? VOLTS_PER_SECOND : -VOLTS_PER_SECOND) * LOOP_SECONDS;
        motor.runVolts(volts);
    }

    @Override
    public boolean isFinished() {
        return phase == Phase.DONE || phase == Phase.STUCK;
    }

    @Override
    public void end(boolean interrupted) {
        motor.runVolts(0.0);
        String name = motor.getConfig().name();
        if (phase == Phase.DONE) {
            Logger.recordOutput(name + "/MeasuredKG", result.kG());
            Logger.recordOutput(name + "/MeasuredKS", result.kS());
            System.out.println(String.format("%s: kG = %.3f, kS = %.3f", name, result.kG(), result.kS()));
        } else {
            System.out.println(name + ": measuring gravity stopped without an answer (" + phase + ")");
        }
    }

    /**
     * The hand math of Section 35.3. Rising takes gravity plus friction, and sinking takes gravity minus friction.
     *
     * @param pull how much of gravity's full pull is felt here: 1 for an elevator, the cosine for an arm
     */
    static Result solve(double risingVolts, double sinkingVolts, double pull) {
        return new Result((risingVolts + sinkingVolts) / 2.0 / pull, (risingVolts - sinkingVolts) / 2.0);
    }

    /** Take away the volts that only make it move at this speed. */
    private double withoutSpeed(double volts) {
        return volts - motor.getConfig().gains().kV() * motor.getVelocity();
    }

    /** With a kG of 1, the gravity formula gives the share of the pull that is felt here. */
    private double pull() {
        return motor.getConfig().gravity().volts(1.0, motor.getPosition());
    }

    /** For tests: what the last finished run found. */
    Result getResult() {
        return result;
    }
}
```

- **`yield`** is new. A `switch` expression gives back a value (Chapter 22). When a case needs more than one line, it gets braces, and `yield` says which value comes out. It is like `return`, but only for the `switch`.
- **`withoutSpeed`** is there because we notice the movement a little late. By then the carriage already has some speed, and a part of the volts is only keeping it moving. Take that part away, with kV.
- **`pull()`** is for the arm. If it starts to rise at 25 degrees below level, it feels only 91 percent of kG. Divide by the cosine, and you get the volts for level. (Do not run this test near straight up. There, the cosine is almost zero, and dividing by almost zero gives nonsense.)
- **`solve`** is the hand math, as a `static` method without any robot in it. That makes it easy to test.

Now give both subsystems a way to start it. In `Elevator`, below `nudge`:

```java
    /** For Test mode: measure kG and kS (Section 35.9). */
    public Command measureGravity() {
        return new MeasureGravity(motor, this).withName("Measure Elevator Gravity");
    }
```

And in `Arm`:

```java
    /** For Test mode: measure kG and kS (Section 35.9). */
    public Command measureGravity() {
        return new MeasureGravity(motor, this).withName("Measure Arm Gravity");
    }
```

Add `MeasureGravityTest` from Section 35.14. It runs the command on both pretend machines, and compares the answer with the answer key. **86 tests.** In our run, it printed:

```text
Elevator: kG = 0.246, kS = 0.100
Arm: kG = 0.333, kS = 0.150
```

By hand, you got 0.25 and 0.33. The hand math, the answer key, and the measurement agree, and they came from three different directions. Commit: `Ch35: Measure gravity and friction`.

> **Is this SysId?**
>
> It is a little cousin. WPILib's SysId tool has analysis types for elevators and arms, and it finds kV and kA as well. You will use it in Chapter 39. For a first safe day with a new mechanism, kG and kS are the two that you need, and kV from the data sheet is close enough.

---

## 35.10 The Intake

The rollers have no place to be. They pull, they push, or they rest. What makes an intake smart is one sensor.

Ours is a **beam break**: a small light on one side of the intake, and an eye on the other. When a game piece is in, the light does not arrive. It plugs into one of the roboRIO's DIO ports (digital input and output), and it says one thing: `true` or `false`.

With that, the intake has four states:

| State | Rollers | Moves on when |
|---|---|---|
| `EMPTY` | Off | Somebody asks for a piece |
| `TAKING_IN` | Pull hard, 6 volts | The beam breaks |
| `HOLDING` | Pull gently, 0.5 volts | Somebody asks to eject |
| `EJECTING` | Push out, -6 volts | The beam is clear, and a quarter of a second more |

That quarter of a second is there because the sensor and the rollers are not in the same spot. When the eye sees light again, the piece still touches the rollers.

A new package, `subsystems.intake`. The constants:

```java
package frc.robot.subsystems.intake;

/** Facts about the intake (Chapter 35). EXAMPLE numbers for a pretend robot: yours come from your fact sheet. */
public final class IntakeConstants {
    private IntakeConstants() {}

    public static final int MOTOR_CAN_ID = 13;
    public static final boolean MOTOR_INVERTED = false;
    public static final int BEAM_DIO_CHANNEL = 0;
    public static final double GEAR_RATIO = 3.0;
    public static final double STATOR_LIMIT_AMPS = 40.0;

    public static final double TAKE_IN_VOLTS = 6.0;
    // A gentle pull, so that a held game piece does not work itself loose.
    public static final double KEEP_VOLTS = 0.5;
    public static final double EJECT_VOLTS = -6.0;
    // Keep pushing this long after the sensor has lost sight of the piece: it still touches the rollers.
    public static final double EJECT_EXTRA_SECONDS = 0.25;
}
```

The interface:

```java
package frc.robot.subsystems.intake;

import org.littletonrobotics.junction.AutoLog;

/** The rollers at the end of the arm, and the sensor that sees a game piece between them (Section 35.10). */
public interface IntakeIO {
    @AutoLog
    public static class IntakeIOInputs {
        public boolean motorConnected = false;
        public double rollerRotationsPerSecond = 0.0;
        public double appliedVolts = 0.0;
        public double currentAmps = 0.0;
        // True while a game piece blocks the light beam.
        public boolean beamBroken = false;
    }

    /** Read the motor and the sensor into {@code inputs}. */
    public default void updateInputs(IntakeIOInputs inputs) {}

    /** Plain volts for the rollers. Positive pulls a game piece in. */
    public default void setVolts(double volts) {}
}
```

The real one. Watch the `!` in front of `beam.get()`. A DIO port says `true` when nothing pulls it down, and for a beam break that means "the light arrives." It also means that an **unplugged** sensor looks like an empty intake:

```java
package frc.robot.subsystems.intake;

import com.ctre.phoenix6.BaseStatusSignal;
import com.ctre.phoenix6.StatusCode;
import com.ctre.phoenix6.StatusSignal;
import com.ctre.phoenix6.configs.TalonFXConfiguration;
import com.ctre.phoenix6.controls.VoltageOut;
import com.ctre.phoenix6.hardware.TalonFX;
import com.ctre.phoenix6.signals.InvertedValue;
import com.ctre.phoenix6.signals.NeutralModeValue;
import edu.wpi.first.math.filter.Debouncer;
import edu.wpi.first.math.filter.Debouncer.DebounceType;
import edu.wpi.first.units.measure.AngularVelocity;
import edu.wpi.first.units.measure.Current;
import edu.wpi.first.units.measure.Voltage;
import edu.wpi.first.wpilibj.DigitalInput;
import frc.robot.util.PhoenixUtil;

/** Real rollers on a Kraken, and a real beam-break sensor on the roboRIO (Section 35.10). */
public class IntakeIOTalonFX implements IntakeIO {
    private final TalonFX motor = new TalonFX(IntakeConstants.MOTOR_CAN_ID);
    private final DigitalInput beam = new DigitalInput(IntakeConstants.BEAM_DIO_CHANNEL);
    private final VoltageOut request = new VoltageOut(0.0);

    private final StatusSignal<AngularVelocity> velocity = motor.getVelocity();
    private final StatusSignal<Voltage> volts = motor.getMotorVoltage();
    private final StatusSignal<Current> current = motor.getStatorCurrent();
    private final Debouncer connectedDebouncer = new Debouncer(0.5, DebounceType.kFalling);

    public IntakeIOTalonFX() {
        TalonFXConfiguration config = new TalonFXConfiguration();
        config.MotorOutput.Inverted = IntakeConstants.MOTOR_INVERTED
            ? InvertedValue.Clockwise_Positive
            : InvertedValue.CounterClockwise_Positive;
        config.MotorOutput.NeutralMode = NeutralModeValue.Brake;
        config.CurrentLimits.StatorCurrentLimit = IntakeConstants.STATOR_LIMIT_AMPS;
        config.CurrentLimits.StatorCurrentLimitEnable = true;
        config.Feedback.SensorToMechanismRatio = IntakeConstants.GEAR_RATIO;
        PhoenixUtil.applyWithRetries(
            () -> motor.getConfigurator().apply(config, PhoenixUtil.CONFIG_TIMEOUT_SECONDS),
            "Intake motor (CAN " + IntakeConstants.MOTOR_CAN_ID + ")");
    }

    @Override
    public void updateInputs(IntakeIOInputs inputs) {
        StatusCode status = BaseStatusSignal.refreshAll(velocity, volts, current);
        inputs.motorConnected = connectedDebouncer.calculate(status.isOK());
        inputs.rollerRotationsPerSecond = velocity.getValueAsDouble();
        inputs.appliedVolts = volts.getValueAsDouble();
        inputs.currentAmps = current.getValueAsDouble();
        inputs.beamBroken = !beam.get();   // true means "the light arrives", so a piece is false
    }

    @Override
    public void setVolts(double volts) {
        motor.setControl(request.withOutput(volts));
    }
}
```

The pretend one lives on a floor that is covered with game pieces. It has to be told whether the rollers are down there, so it takes a `BooleanSupplier`:

```java
package frc.robot.subsystems.intake;

import edu.wpi.first.math.system.plant.DCMotor;
import edu.wpi.first.math.system.plant.LinearSystemId;
import edu.wpi.first.math.util.Units;
import edu.wpi.first.wpilibj.simulation.DCMotorSim;
import java.util.function.BooleanSupplier;

/** Pretend rollers, and a floor that is covered with pretend game pieces (Section 35.10). */
public class IntakeIOSim implements IntakeIO {
    private static final double LOOP_SECONDS = 0.02;
    private static final double ROLLER_INERTIA_KG_METERS_SQUARED = 0.002;
    private static final DCMotor MOTOR = DCMotor.getKrakenX60(1);
    // The rollers must turn this far to pull a piece all the way in, or to push it all the way out.
    private static final double ROTATIONS_PER_PIECE = 5.0;

    private final BooleanSupplier isAtFloor;
    private final DCMotorSim rollers = new DCMotorSim(
        LinearSystemId.createDCMotorSystem(MOTOR, ROLLER_INERTIA_KG_METERS_SQUARED, IntakeConstants.GEAR_RATIO), MOTOR);
    private double volts = 0.0;
    // How far a piece has come in: 0 is not at all, and ROTATIONS_PER_PIECE is all the way.
    private double pieceRotations = 0.0;

    /** @param isAtFloor whether the rollers are down where the game pieces are */
    public IntakeIOSim(BooleanSupplier isAtFloor) {
        this.isAtFloor = isAtFloor;
    }

    @Override
    public void updateInputs(IntakeIOInputs inputs) {
        rollers.setInputVoltage(volts);
        rollers.update(LOOP_SECONDS);

        double turned = Units.radiansToRotations(rollers.getAngularVelocityRadPerSec()) * LOOP_SECONDS;
        // A new piece can come in only from the floor. One that is already in can always move.
        if (pieceRotations > 0.0 || isAtFloor.getAsBoolean()) {
            pieceRotations = Math.max(0.0, Math.min(pieceRotations + turned, ROTATIONS_PER_PIECE));
        }

        inputs.motorConnected = true;
        inputs.rollerRotationsPerSecond = Units.radiansToRotations(rollers.getAngularVelocityRadPerSec());
        inputs.appliedVolts = volts;
        inputs.currentAmps = Math.abs(rollers.getCurrentDrawAmps());
        inputs.beamBroken = pieceRotations >= ROTATIONS_PER_PIECE;
    }

    @Override
    public void setVolts(double volts) {
        this.volts = volts;
    }
}
```

And the subsystem:

```java
package frc.robot.subsystems.intake;

import edu.wpi.first.wpilibj.Alert;
import edu.wpi.first.wpilibj.Alert.AlertType;
import edu.wpi.first.wpilibj2.command.Command;
import edu.wpi.first.wpilibj2.command.Commands;
import edu.wpi.first.wpilibj2.command.SubsystemBase;
import org.littletonrobotics.junction.Logger;

/** The rollers at the end of the arm. A small state machine, made of commands (Sections 22.7 and 35.10). */
public class Intake extends SubsystemBase {
    /** What the intake is doing, and how hard its rollers pull while it does it. */
    public enum State {
        EMPTY(0.0),
        TAKING_IN(IntakeConstants.TAKE_IN_VOLTS),
        HOLDING(IntakeConstants.KEEP_VOLTS),
        EJECTING(IntakeConstants.EJECT_VOLTS);

        private final double volts;

        State(double volts) {
            this.volts = volts;
        }
    }

    private final IntakeIO io;
    private final IntakeIOInputsAutoLogged inputs = new IntakeIOInputsAutoLogged();
    private final Alert motorSilentAlert =
        new Alert("Intake motor (CAN " + IntakeConstants.MOTOR_CAN_ID + ") is not answering.", AlertType.kError);
    private State state = State.EMPTY;

    public Intake(IntakeIO io) {
        this.io = io;
        setDefaultCommand(keepOrRest());
    }

    @Override
    public void periodic() {
        io.updateInputs(inputs);
        Logger.processInputs("Intake", inputs);
        motorSilentAlert.set(!inputs.motorConnected);
        Logger.recordOutput("Intake/State", state);
    }

    /** Nobody asks for anything: keep what we have, or rest. */
    public Command keepOrRest() {
        return run(() -> setState(hasPiece() ? State.HOLDING : State.EMPTY)).withName("Keep Or Rest");
    }

    /** Pull until a game piece is in. */
    public Command takeIn() {
        return run(() -> setState(State.TAKING_IN)).until(this::hasPiece).withName("Take In");
    }

    /** Push the game piece out, and a little longer, to be sure. */
    public Command eject() {
        return run(() -> setState(State.EJECTING))
            .raceWith(Commands.waitUntil(() -> !hasPiece())
                .andThen(Commands.waitSeconds(IntakeConstants.EJECT_EXTRA_SECONDS)))
            .withName("Eject");
    }

    /** Is there a game piece between the rollers? */
    public boolean hasPiece() {
        return inputs.beamBroken;
    }

    /** What the intake is doing right now. */
    public State getState() {
        return state;
    }

    private void setState(State next) {
        state = next;
        io.setVolts(next.volts);
    }
}
```

Where is the state machine? In Chapter 22, `FollowLine` had one big `switch`. Here, each state belongs to a **command**, and the scheduler does the switching. `takeIn()` ends when the beam breaks. Then nobody requires the intake, its default command starts, sees a piece, and holds it. You wrote two short commands and a default, and got four states. Section 22.7 said that a command group can be a state machine. This is the same thing, with the scheduler as the group.

**The enum carries its volts.** `HOLDING(IntakeConstants.KEEP_VOLTS)` calls a constructor, once for each constant. It is the same idea as a record: the state and its number cannot get separated, and a fifth state without a number does not compile.

> **Check yourself**
>
> `eject()` waits until there is no piece, and then a quarter of a second. What does it do when the driver ejects with an **empty** intake? Is that a problem? (Answer below.)

> **Answer**
>
> "No piece" is true at once, so the rollers push for a quarter of a second, and stop. That is harmless. It is even useful: a piece that is half in, where the sensor cannot see it, gets thrown out.

Build, add `IntakeTest`, and you are at **88**. Commit: `Ch35: A roller intake that knows what it holds`.

---

## 35.11 Two Machines, One Space

You can now move the elevator, and you can move the arm. Here is what happens when you press both buttons at once. The carriage shoots up while the arm sticks out by half a meter, and the arm catches the edge of a goal. Or the carriage comes down while the arm hangs below it, and the intake meets the bumper, with the weight of the elevator behind it.

Each mechanism did exactly what it was told. The problem lives **between** them, so neither subsystem can solve it. We need something that knows both. FRC teams call it the **superstructure**: everything above the drivetrain, seen as one machine.

### Places, not positions

Nobody on the drive team thinks "0.95 meters and 35 degrees." They think "high." So give the useful combinations names. A new package, `frc.robot.superstructure`, with `Goal.java`:

```java
package frc.robot.superstructure;

import edu.wpi.first.math.geometry.Rotation2d;

/** The places that the elevator and the arm go to together (Section 35.11). EXAMPLE numbers for a pretend robot. */
public enum Goal {
    STOW(0.0, 90.0),      // folded up, for driving
    FLOOR(0.0, -20.0),    // rollers just above the carpet
    LOW(0.30, 35.0),
    HIGH(0.95, 35.0);

    private final double heightMeters;
    private final Rotation2d armAngle;

    Goal(double heightMeters, double armDegrees) {
        this.heightMeters = heightMeters;
        armAngle = Rotation2d.fromDegrees(armDegrees);
    }

    public double heightMeters() {
        return heightMeters;
    }

    public Rotation2d armAngle() {
        return armAngle;
    }
}
```

An enum with two values for each constant. Where do such numbers come from? From Chapter 13's triangles. The joint sits 0.30 meters above the carpet when the elevator is down, and the arm is 0.60 meters long:

```
height of the intake = 0.30 + elevator + 0.60 × sin(angle)
reach of the intake  = 0.60 × cos(angle)
```

| Goal | Height of the intake | Reach |
|---|---|---|
| `FLOOR` | 0.30 + 0 - 0.21 = 0.09 m | 0.56 m |
| `LOW` | 0.30 + 0.30 + 0.34 = 0.94 m | 0.49 m |
| `HIGH` | 0.30 + 0.95 + 0.34 = 1.59 m | 0.49 m |

> **Check yourself**
>
> The game has a goal at 1.20 meters. The arm should come in at 35 degrees again. How high must the elevator go? (Answer at the end of this section.)

Real games also have rules about how high a robot may be, and how far it may reach outside its frame. Read that year's manual before you choose these numbers. An arm that is perfect and against the rules stays in the pit.

### One rule

> **The elevator travels only while the arm is tucked.**

Tucked means straight up, or nearly. It is not the fastest way to move, but it is easy to say, easy to check, and always safe on this robot. It also keeps the weight in the middle while things are moving.

The obvious way to write it is a sequence: tuck the arm, then move the elevator, then swing out. Three commands with `andThen`, and it would work, until the operator **changes their mind**. They press HIGH, and half a second later, with the carriage on its way, they press FLOOR. The new sequence starts from the beginning, in the middle of something. Is the arm tucked now? Is the elevator moving? A sequence remembers which step it is in. It does not look at the robot.

So do not write a plan. Write a **decision**, and make it again in every loop, from what the robot looks like right now:

1. Is the elevator at the goal's height? Then swing the arm to the goal's angle.
2. If not: is the arm tucked? Then let the elevator travel.
3. If not: tuck the arm. The elevator keeps the goal that it had.

`Superstructure.java`:

```java
package frc.robot.superstructure;

import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.wpilibj.util.Color;
import edu.wpi.first.wpilibj2.command.Command;
import edu.wpi.first.wpilibj2.command.Commands;
import frc.robot.subsystems.arm.Arm;
import frc.robot.subsystems.elevator.Elevator;
import org.littletonrobotics.junction.Logger;

/**
 * Moves the elevator and the arm together, by one rule: the elevator travels only while the arm is tucked
 * (Section 35.11). Every command that moves the two should come from here.
 */
public class Superstructure {
    // Straight up is tucked, and anything steeper than this is good enough to start the elevator.
    static final Rotation2d TUCKED = Rotation2d.kCCW_90deg;
    static final double TUCKED_ENOUGH_DEGREES = 80.0;
    // Above this, the robot is top-heavy, and should drive slowly.
    private static final double TALL_METERS = 0.5;

    /** What to ask of the two mechanisms in this loop. */
    record Step(double heightMeters, Rotation2d armAngle) {}

    private final Elevator elevator;
    private final Arm arm;
    private final SuperstructureDrawing measured = new SuperstructureDrawing("Superstructure/Measured", Color.kOrange);
    private final SuperstructureDrawing goals = new SuperstructureDrawing("Superstructure/Goals", Color.kGray);

    public Superstructure(Elevator elevator, Arm arm) {
        this.elevator = elevator;
        this.arm = arm;
    }

    /**
     * The rule, as a pure function: where should both of them be heading right now?
     *
     * @param goal where we want to end up
     * @param elevatorThere whether the elevator is already at the goal's height
     * @param elevatorHeading the height that the elevator is heading for now
     * @param arm where the arm points now
     */
    static Step decide(Goal goal, boolean elevatorThere, double elevatorHeading, Rotation2d arm) {
        if (elevatorThere) {
            return new Step(goal.heightMeters(), goal.armAngle());   // the height is right: swing out
        }
        if (isTucked(arm)) {
            return new Step(goal.heightMeters(), TUCKED);            // the arm is out of the way: travel
        }
        return new Step(elevatorHeading, TUCKED);                    // first, get the arm out of the way
    }

    /** Take both mechanisms to a goal, and end when they are there. Homes the elevator first if it has to. */
    public Command goTo(Goal goal) {
        return home().onlyIf(() -> !elevator.isHomed())
            .andThen(Commands.run(() -> moveToward(goal), elevator, arm).until(() -> isAt(goal)))
            .withName("Go To " + goal);
    }

    /** Tuck the arm, and then let the elevator find its bottom. */
    public Command home() {
        return arm.run(() -> arm.setGoal(TUCKED)).until(() -> isTucked(arm.getAngle()))
            .andThen(elevator.home())
            .withName("Home");
    }

    /** Draw both mechanisms for AdvantageScope. Call this once per loop. */
    public void log() {
        measured.update(elevator.getHeightMeters(), arm.getAngle());
        goals.update(elevator.getGoalMeters(), arm.getGoal());
    }

    /** Are both mechanisms at this goal? */
    public boolean isAt(Goal goal) {
        return elevator.isHomed() && elevator.isNear(goal.heightMeters()) && arm.isNear(goal.armAngle());
    }

    /** Is the carriage so high that the robot could tip? */
    public boolean isTall() {
        return elevator.getHeightMeters() > TALL_METERS;
    }

    private void moveToward(Goal goal) {
        Step step = decide(goal, elevator.isNear(goal.heightMeters()), elevator.getGoalMeters(), arm.getAngle());
        elevator.setGoalMeters(step.heightMeters());
        arm.setGoal(step.armAngle());
        Logger.recordOutput("Superstructure/Goal", goal);
    }

    private static boolean isTucked(Rotation2d arm) {
        return arm.getDegrees() >= TUCKED_ENOUGH_DEGREES;
    }
}
```

`decide` is a **pure function**: it takes facts, gives back an answer, and touches nothing (Chapter 23). There is no memory in it of what was asked before, so changing your mind is not a special case. It is just the next loop.

Notice also what `Superstructure` is **not**. It does not extend `SubsystemBase`. The elevator and the arm are the subsystems, and `goTo` requires both of them, because `Commands.run(..., elevator, arm)` says so. If anything else wants the arm while the two are moving, the scheduler interrupts the whole movement, and never half of it.

`goTo` also takes care of homing. The first goal of the day finds the bottom first, and the operator does not have to remember it.

> **Is it done, or is it holding?**
>
> `goTo` ends when both have arrived. Then the default commands take over, Hold Height and Hold Angle, and they hold the same goals. So the arm stays up although nobody is commanding it anymore. That is what default commands are for.

### The picture

AdvantageScope can draw sticks. This class gives it an elevator and an arm. `SuperstructureDrawing.java`:

```java
package frc.robot.superstructure;

import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.wpilibj.util.Color;
import edu.wpi.first.wpilibj.util.Color8Bit;
import frc.robot.subsystems.arm.ArmConstants;
import org.littletonrobotics.junction.Logger;
import org.littletonrobotics.junction.mechanism.LoggedMechanism2d;
import org.littletonrobotics.junction.mechanism.LoggedMechanismLigament2d;

/** A stick drawing of the elevator and the arm, seen from the side, for AdvantageScope (Section 35.12). */
public class SuperstructureDrawing {
    // How high the arm's joint is above the carpet when the elevator is at the bottom. EXAMPLE number.
    private static final double JOINT_METERS = 0.30;
    private static final double LINE_WIDTH = 8.0;

    private final String logName;
    private final LoggedMechanism2d canvas = new LoggedMechanism2d(2.0, 2.0);
    private final LoggedMechanismLigament2d elevator;
    private final LoggedMechanismLigament2d arm;

    /**
     * @param logName where the drawing goes in the log
     * @param color the color of its lines
     */
    public SuperstructureDrawing(String logName, Color color) {
        this.logName = logName;
        // Two sticks: the elevator stands on the robot, and the arm sits on the elevator's end.
        elevator = canvas.getRoot("Robot", 1.0, 0.0)
            .append(new LoggedMechanismLigament2d("Elevator", JOINT_METERS, 90.0, LINE_WIDTH, new Color8Bit(color)));
        arm = elevator.append(
            new LoggedMechanismLigament2d("Arm", ArmConstants.LENGTH_METERS, 0.0, LINE_WIDTH, new Color8Bit(color)));
    }

    /** Move the sticks, and log the picture. */
    public void update(double heightMeters, Rotation2d armAngle) {
        elevator.setLength(JOINT_METERS + heightMeters);
        // A stick's angle counts from the stick it sits on, and the elevator already points up.
        arm.setAngle(armAngle.minus(Rotation2d.kCCW_90deg));
        Logger.recordOutput(logName, canvas);
    }
}
```

### A second controller

A driver who has to steer a robot should not have to think about elevator heights. Most teams give the mechanisms to a second person, the **operator**. Here is the plan for both of them:

| | Driver (port 0) | Operator (port 1) |
|---|---|---|
| Looks at | The field | The game piece |
| Sticks | Drive | Nothing |
| Right bumper | Slow | **Hold to pick up**, let go to stow |
| Left bumper | Robot-oriented | Eject |
| A, X, Y | X lines up with a tag | Stow, low, high |
| Start | Set the heading | Home the elevator |

First, the port. In `Constants.OperatorConstants`:

```java
        public static final int DRIVER_CONTROLLER_PORT = 0;
        public static final int OPERATOR_CONTROLLER_PORT = 1;
```

Now `RobotContainer`. New constants and fields:

```java
    // The direction check for each mechanism (Section 35.13): barely enough to move it.
    private static final double ELEVATOR_NUDGE_VOLTS = 0.8;
    private static final double ARM_NUDGE_VOLTS = 0.8;
```

```java
    private final Elevator elevator;
    private final Arm arm;
    private final Intake intake;
    private final Superstructure superstructure;
```

```java
    private final CommandXboxController operator =
        new CommandXboxController(OperatorConstants.OPERATOR_CONTROLLER_PORT);
```

In the constructor, after `vision`:

```java
        PositionIO elevatorIO = switch (mode) {
            case REAL -> new PositionIOTalonFX(ElevatorConstants.CONFIG);
            case SIM -> new ElevatorIOSim(0.0);
            case REPLAY -> new PositionIO() {};
        };
        elevator = new Elevator(elevatorIO);

        PositionIO armIO = switch (mode) {
            case REAL -> new PositionIOTalonFX(ArmConstants.CONFIG);
            case SIM -> new ArmIOSim(Goal.STOW.armAngle());
            case REPLAY -> new PositionIO() {};
        };
        arm = new Arm(armIO);
        superstructure = new Superstructure(elevator, arm);

        IntakeIO intakeIO = switch (mode) {
            case REAL -> new IntakeIOTalonFX();
            case SIM -> new IntakeIOSim(() -> superstructure.isAt(Goal.FLOOR));
            case REPLAY -> new IntakeIO() {};
        };
        intake = new Intake(intakeIO);
```

`ElevatorConstants.CONFIG` and `ArmConstants.CONFIG` go into the **same** class for the real robot. For the simulator, each one has its own.

Below `alignToTag()`, the command that uses all three mechanisms:

```java
    /** Reach down with the rollers turning, and fold up again as soon as a game piece is in (Section 35.11). */
    Command pickUp() {
        return superstructure.goTo(Goal.FLOOR).alongWith(intake.takeIn())
            .andThen(superstructure.goTo(Goal.STOW).deadlineFor(intake.keepOrRest()))
            .withName("Pick Up");
    }
```

Read it aloud: go to the floor, along with taking in; when both are done, go to stow. And what is `deadlineFor(intake.keepOrRest())` for? This is a small trap. A command group requires **everything** that any part of it needs, for the whole time. While `pickUp` is folding up, the intake still belongs to it, so the intake's default command cannot run. Without that line, the rollers would keep the last volts they got, and pull with 6 volts on a piece that is already in. So the group has to say what the intake does in its second half. `PickUpTest` checks it.

The `log()` method, and two small doors for the tests:

```java
    /** Once per loop: the drawings that belong to no single subsystem. */
    public void log() {
        superstructure.log();
    }

    /** For tests: the elevator and the arm together. */
    Superstructure getSuperstructure() {
        return superstructure;
    }

    /** For tests: the rollers. */
    Intake getIntake() {
        return intake;
    }
```

Call it at the end of `robotPeriodic()` in `Robot.java`:

```java
    public void robotPeriodic() {
        CommandScheduler.getInstance().run();
        robotContainer.log();
    }
```

A robot with its weight up high tips over easily. So the driver gets slow mode for free, whenever the carriage is above half a meter. In `configureBindings()`, change one line of the default command:

```java
            controller.rightBumper().or(superstructure::isTall),   // a tall robot tips easily: always slow
```

`controller.rightBumper()` is a `Trigger`, and a `Trigger` can be combined with any yes-or-no question. The bumper, **or** a tall robot.

At the end of `configureBindings()`, call `configureOperatorBindings();`, and add the method:

```java
    /** The second controller: everything above the drivetrain (Section 35.11). */
    private void configureOperatorBindings() {
        Trigger teleop = RobotModeTriggers.teleop();
        operator.rightBumper().and(teleop).whileTrue(pickUp());
        operator.rightBumper().and(teleop).onFalse(superstructure.goTo(Goal.STOW));
        operator.leftBumper().and(teleop).whileTrue(intake.eject());
        operator.a().and(teleop).onTrue(superstructure.goTo(Goal.STOW));
        operator.x().and(teleop).onTrue(superstructure.goTo(Goal.LOW));
        operator.y().and(teleop).onTrue(superstructure.goTo(Goal.HIGH));
        operator.start().and(teleop).onTrue(superstructure.home());

        // Before anything may go to a goal: which way is up, and how heavy is it? (Sections 35.9 and 35.13)
        Trigger test = RobotModeTriggers.test();
        operator.povUp().and(test).whileTrue(elevator.nudge(ELEVATOR_NUDGE_VOLTS));
        operator.povDown().and(test).whileTrue(elevator.nudge(-ELEVATOR_NUDGE_VOLTS));
        operator.povRight().and(test).whileTrue(arm.nudge(ARM_NUDGE_VOLTS));
        operator.povLeft().and(test).whileTrue(arm.nudge(-ARM_NUDGE_VOLTS));
        operator.y().and(test).whileTrue(elevator.measureGravity());
        operator.b().and(test).whileTrue(arm.measureGravity());
    }
```

Add the operator's table to the comment above `configureBindings()` too, as you did for the driver's. The next person who asks "what does Y do?" will look there.

And the new imports:

```java
import edu.wpi.first.wpilibj2.command.button.Trigger;
import frc.robot.subsystems.arm.Arm;
import frc.robot.subsystems.arm.ArmConstants;
import frc.robot.subsystems.arm.ArmIOSim;
import frc.robot.subsystems.elevator.Elevator;
import frc.robot.subsystems.elevator.ElevatorConstants;
import frc.robot.subsystems.elevator.ElevatorIOSim;
import frc.robot.subsystems.intake.Intake;
import frc.robot.subsystems.intake.IntakeIO;
import frc.robot.subsystems.intake.IntakeIOSim;
import frc.robot.subsystems.intake.IntakeIOTalonFX;
import frc.robot.subsystems.mechanism.PositionIO;
import frc.robot.subsystems.mechanism.PositionIOTalonFX;
import frc.robot.superstructure.Goal;
import frc.robot.superstructure.Superstructure;
```

Add `SuperstructureTest` and `PickUpTest`. **93 tests, all green.** Commit: `Ch35: Superstructure, operator controls, and picking up`.

> **Answer**
>
> 1.20 - 0.30 - 0.60 × sin(35) = 1.20 - 0.30 - 0.34 = **0.56 meters**.

---

## 35.12 Watch It in the Simulator

You need two controllers now, or one that you move. Run **WPILib: Simulate Robot Code**. In the Simulation GUI, drag the driver's controller to **Joystick[0]** and the operator's to **Joystick[1]**. If you have only one, put it in slot 1 for this section. The drivetrain can wait.

> **No controller at all?**
>
> Your keyboard can play the operator. Drag **Keyboard 0** to **Joystick[1]**, and open **DS** > **Keyboard 0 Settings**. It starts with only 4 buttons, and you need 8. Under **Buttons**, press **+** until the count is 8. Then click the box beside a button, and press the key you want for it:
>
> | Controller | Button number | Key |
> |---|---|---|
> | A, B, X, Y | 1, 2, 3, 4 | Z, X, C, V (already set) |
> | Left bumper | 5 | B |
> | Right bumper | 6 | N |
> | Start | 8 | M |
>
> Careful: the **X key** is the controller's **B**. Click an empty part of the simulator's window before you press keys, or it will not hear them. The simulator saves these settings in `simgui-ds.json`. Add that name to `.gitignore`, below `simgui.json`.

Connect AdvantageScope. Open a new **Mechanism** tab, and drag `RealOutputs` > `Superstructure` > `Measured` into it. Then add `Goals` from the same place. Orange is where the mechanisms **are**. Gray is where they are **heading**. At rest, you see only orange, because it covers the gray. Open a line graph as well, **before you press anything**, so that it catches the first climb. Fill it with `RealOutputs` > `Elevator` > `HeightMeters` and `GoalMeters`, and `Arm` > `AngleDegrees` and `GoalDegrees`.

### Step 1: The first press of the day

Enable **Teleop** (the simulator calls it **Teleoperated**). Look at the alerts, on the **Driver** tab that you made in Elastic in Chapter 27. You can also drag `RealOutputs` > `Alerts` into the line graph's **Discrete Fields**, where a bar shows how long each one lasts. There it is: "The elevator does not know its height." ("Pigeon 2 is not answering" is there too, and it stays. The simulator has no pretend Pigeon, as you know from Section 30.4.) Now press **Y**.

The arm is already up, so the elevator homes at once, in about a third of a second, because it starts at the bottom. The alert goes away, the carriage travels, and only then does the arm swing out.

How long should that take? The elevator needs 0.95 / 1.0 + 0.5 = 1.45 seconds. The arm swings 55 degrees, or 0.153 rotations. That is a triangle: 2 × √(0.153 / 1.5) = 0.64 seconds. Together, 2.1 seconds. In our simulator it takes 1.96 seconds after homing. It is a bit quicker than the math, because "close enough" counts as there.

### Step 2: Read the lines

Look at `HeightMeters` during the climb. It is a smooth S. Now add the elevator's `PositionRotations` and `ProfileRotations` inputs to a second graph. The two lines lie almost on top of each other. This is what good feedforward looks like.

Now break it. Stop the simulator, set `KG_VOLTS` and kV of the arm to 0 and its kP to 20, and send it to LOW again. The arm swings late, and stops more than 2 degrees too low. That is outside the tolerance, so `goTo` never ends. And here, friction is even helping, because the arm came from above. When we sent the same arm to the same angle from below, it stopped 8 degrees too low. Section 35.3 warned you. Put the numbers back.

### Step 3: Pick up

Hold the **right bumper**. The arm swings down, the rollers turn, and the pretend floor gives you a piece. The arm folds up by itself. Watch `RealOutputs` > `Intake` > `State` go from `EMPTY` to `TAKING_IN` to `HOLDING`. From stow and back, it takes our simulator about 2.1 seconds. Try letting go too early.

Then press **X** to go to LOW, and the **left bumper** to eject.

### Step 4: Change your mind

This is the important one. Press **Y**, and while the carriage is on its way up, press **A**. Then X. Then Y. Be as rude as you can. Watch the orange sticks: the elevator must never travel with the arm out. Whatever you do, the rule holds, because the rule never remembers what you did before.

### Step 5: Disable

Go to HIGH, and disable. The arm falls over within about ten seconds. The carriage sinks slowly. In our simulator, it takes about 50 seconds from the top, because the motor brakes and there is friction. **Yours may be much faster.** Now enable again, halfway down. Nothing jumps.

> **What this simulator cannot tell you**
>
> The pretend arm is a perfectly even stick, and its joint has no slack. The pretend carriage never tilts in its rails. No cable gets caught, and no chain skips a tooth. And the elevator and the arm do not feel each other: a real carriage gets a shove when the arm swings. The numbers in this section prove that your **code** is right. They say nothing about your robot.

---

## 35.13 On the Real Robot

This section has not been tried on a real robot. The code has run in our simulator and against CTRE's simulated Talon FX, and nowhere else. The steps come from the documentation and from the order in which things can hurt you. Where your robot disagrees with the book, believe the robot, and write it on the fact sheet.

> **Rules for mechanisms on a real robot**
>
> 1. **What is up can come down.** Before anybody reaches under the carriage or into the elevator: disable, strap or block the carriage, and switch the robot off at the main breaker. In that order. A disabled robot does **not** hold its mechanisms.
> 2. **Look for the pinch points together**, before the first enable. Where does the carriage pass the frame? Where does a chain run onto a sprocket? Mark them with bright tape. No fingers, no sleeves, no long hair near them.
> 3. **Know how far it swings.** Tape the arm's full circle on the floor, and stay outside it. Nobody's face is ever at the height of the intake.
> 4. Robot **on blocks**, wheels in the air. Safety glasses on. A safety person at the laptop with a hand on **Enter** and an eye on the space bar.
> 5. **No Teleop and no Autonomous until Steps 1 to 4 are done.** In those modes, the arm holds itself with its feedback loop. If its motor or its CANcoder is backward, that loop pushes the wrong way, harder and harder. In Test mode, nothing holds: only the buttons move things, and only with a few volts.

### Step 1: Facts first

Robot off. Fill in the fact sheet for each mechanism, and copy the numbers into the three `Constants` files. Mark every number that is still a guess.

| Fact | Elevator | Arm | Intake |
|---|---|---|---|
| Motor CAN ID (Tuner X, Blink) | | | |
| Gear ratio (count the teeth, or ask the builders) | | | |
| Meters for each turn of the drum, or length of the arm | | | |
| Travel: from the lowest to the highest place | | | |
| Weight of what it moves (a scale, before it is mounted) | | | |
| kG by hand (Section 35.3) | | | |
| Other sensors: CANcoder ID, DIO port | | | |

Set the top speeds to a **quarter** of ours for the first day: 0.25 meters per second for the elevator, and 0.1 rotations per second for the arm.

> **Two stages?**
>
> Many elevators have a second stage that rides on the first, and then the carriage moves twice as far for each turn of the drum. Put the real number into `METERS_PER_ROTATION`. Work it out by hand, and check it with a tape in Step 6. Hold the hand math of kG to the same rule: if the carriage moves twice as far, the motor needs twice the twist.

### Step 2: Sensors, with the robot disabled

Deploy. Leave the robot disabled, and look at AdvantageScope.

- **The arm's direction.** Two people. One lifts the arm slowly by hand, and the other reads `Arm` > `PositionRotations`. It must **grow** when the arm goes up. If it shrinks, set the encoder's `inverted` to true, deploy, and look again.
- **The arm's zero.** Hold the arm exactly level, with a spirit level on it. Read `PositionRotations`. The offset is **minus** the reading, as in Section 29.9. Type it in, deploy, and check three angles: hanging down, level, and straight up should read about -0.07, 0.00, and 0.25.
- **The intake's eye.** Put your hand in the beam. `BeamBroken` must turn true. Then unplug the sensor, and write down what the program believes now.

Do the offset before you try to move the arm. The Talon FX has its fences switched on, and with a wrong zero, the arm may look as if it were outside them. Then the motor refuses to move one way.

### Step 3: Which way is up?

The elevator is at the bottom. The arm hangs down. Everybody is outside the tape. Choose **Test**. "Enabling!"

On the operator's controller, tap the D-pad **up** for a moment, and let go. The carriage should rise a little, and sink again when you let go. Then D-pad **right** for the arm. It should go up.

| | Goes up? | If not |
|---|---|---|
| Elevator, D-pad up | | `inverted` to `true` in `ElevatorConstants` |
| Arm, D-pad right | | `inverted` to `true` in `ArmConstants` |

If nothing moves at all, 0.8 volts may not be enough for your robot. Go up in steps of 0.2. If you need more than about 2 volts, look for a mechanical reason first.

### Step 4: Weigh them

Still in Test mode. The elevator is at the bottom, and the arm hangs down. Hold **Y** until the elevator has gone up a little and has started to come down. The answer is in the console, and in `RealOutputs` > `Elevator` > `MeasuredKG`. Then hold **B** for the arm. Do each one three times:

| | By hand | 1 | 2 | 3 | Average |
|---|---|---|---|---|---|
| Elevator kG | | | | | |
| Elevator kS | | | | | |
| Arm kG | | | | | |
| Arm kS | | | | | |

Is the measured kG close to your hand math? If it is twice as big, there is probably a mistake in a gear ratio, or something is rubbing. Find out which. Then put the measured numbers into the constants.

### Step 5: Home

This is the first time in **Teleop**. The arm will hold itself now. Watch it, with a hand on Enter. If it shakes or runs away, disable, and go back to Step 2.

The elevator is at the bottom. Press the operator's **Start**. The arm tucks, the carriage presses down, the console says `Elevator homed`, and the alert goes away.

The honest test comes in the next step. When the carriage stands at LOW for the first time, press **Start** again. The carriage should come down gently and stop at the bottom. Right before the console says `Elevator homed`, `HeightMeters` should already read about zero. If it does not, the elevator has lost count on the way.

### Step 6: The first goals

Press **X**, for LOW. It should be slow, smooth, and boring. Measure with a tape: is the carriage really 0.30 meters above its lowest place? If it is off by a share, like 5 percent, `METERS_PER_ROTATION` is wrong. If it is off by a fixed amount, the zero is.

| Goal | Height on paper | Height with a tape | Arm on paper | Arm with an angle finder |
|---|---|---|---|---|
| STOW | | | | |
| FLOOR | | | | |
| LOW | | | | |
| HIGH | | | | |

Go to HIGH last, and with the robot on the floor, not on blocks. Is it steady?

### Step 7: Faster, and tuned

Look at the goal, the setpoint, and the position in one graph.

1. **The position is behind the setpoint the whole way?** Raise kV a little.
2. **It arrives, and stops too low or too high?** That is kG. Below: more. Above: less.
3. **It is close, but never quite there?** Raise kP by a quarter. If it starts to buzz or shake, go back one step.
4. Then double the speeds. Look again. Double them again only if the lines still lie on top of each other, and if the robot does not rock.

### Step 8: Pick something up

Robot on the floor, piece in front of it, everybody outside the tape. Hold the right bumper. Then stow, drive slowly, and score it in a box.

Take a video. This is the first time that a robot of yours has **done** something.

### When something looks wrong

| What you see | What it usually means |
|---|---|
| "Elevator motor is not answering" | CAN ID, power, or a loose CAN wire (Section 28.10) |
| The arm runs to one end as soon as you enable Teleop | The motor and the CANcoder disagree about "up." Disable. Steps 2 and 3 |
| The D-pad moves the arm one way, but not the other | A fence in the Talon FX. The offset is wrong (Step 2) |
| Y does nothing except tucking the arm | The elevator is still homing, or the motor pushes the wrong way (Step 3) |
| Homing ends in the middle of nowhere | Something is rubbing. Do not raise the volts. Find it |
| The arm is fine when level, and drifts when it is high | Zero is not level, so the cosine helps at the wrong place |
| It holds well empty, and sinks with a game piece | The piece has weight. Measure kG with a piece in, and use a number in between |
| The elevator stops short of HIGH | The fence at the top. Is `MAX_HEIGHT_METERS` the real travel, and was it homed at the bottom? |
| The rollers do not stop when a piece is in | `BeamBroken` never turns true. Clean the sensor, and check the DIO port |
| "Un-homed" in the middle of a match | The motor went silent for half a second. That is a wiring problem, and the code just saved your elevator |

Commit your measurements:

```bash
git add .
git commit -m "Ch35: Measured gravity, offsets, and travel of our mechanisms"
git push
```

---

## 35.14 Tests: Twenty-Four More

### The motor with a goal: six tests

A fake IO first, in `src/test/java/frc/robot/subsystems/mechanism`:

```java
package frc.robot.subsystems.mechanism;

/** A pretend motor for tests: it is wherever the test says, and remembers what it was asked for (Section 35.14). */
class FakePositionIO implements PositionIO {
    boolean connected = true;
    double positionRotations = 0.0;
    double goalRotations = 0.0;
    double volts = 0.0;

    @Override
    public void updateInputs(PositionIOInputs inputs) {
        inputs.motorConnected = connected;
        inputs.encoderConnected = true;
        inputs.positionRotations = positionRotations;
    }

    @Override
    public void setGoal(double rotations) {
        goalRotations = rotations;
    }

    @Override
    public void setVolts(double volts) {
        this.volts = volts;
    }
}
```

And the rules of `PositionMotor`, on a made-up mechanism, together with the cosine from Section 35.3:

```java
package frc.robot.subsystems.mechanism;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.first.hal.HAL;
import edu.wpi.first.wpilibj.simulation.DriverStationSim;
import frc.robot.subsystems.mechanism.PositionConfig.Gravity;
import frc.robot.subsystems.mechanism.PositionConfig.Motion;
import frc.robot.util.MotorGains;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The rules that every mechanism follows, and the hand math of Section 35.3. */
class PositionMotorTest {
    // A made-up mechanism that travels from 0 to 5 rotations.
    private static final PositionConfig CONFIG = new PositionConfig(
        "Test", 50, false, 1.0, 20.0, new MotorGains(0.0, 0.0, 1.0, 0.0), 0.0, Gravity.CONSTANT,
        new Motion(1.0, 1.0, 0.0, 5.0, 0.1), Optional.empty());

    private final FakePositionIO io = new FakePositionIO();
    private PositionMotor motor;

    @BeforeEach
    void setUp() {
        HAL.initialize(500, 0);
        setEnabled(true);
        motor = new PositionMotor(io, CONFIG);
        motor.periodic();
    }

    @AfterEach
    void tearDown() {
        DriverStationSim.resetData();
        DriverStationSim.notifyNewData();
    }

    private static void setEnabled(boolean enabled) {
        DriverStationSim.setEnabled(enabled);
        DriverStationSim.notifyNewData();
    }

    @Test
    void aGoalOutsideTheTravelStopsAtTheFence() {
        motor.setGoal(7.0);
        assertEquals(5.0, io.goalRotations, 1e-9);

        motor.setGoal(-1.0);
        assertEquals(0.0, io.goalRotations, 1e-9);
    }

    @Test
    void closeEnoughCountsAsThere() {
        motor.setGoal(3.0);
        io.positionRotations = 2.8;
        motor.periodic();
        assertFalse(motor.isAtGoal());

        io.positionRotations = 2.95;
        motor.periodic();
        assertTrue(motor.isAtGoal());
    }

    @Test
    void enablingNeverMakesItJump() {
        motor.setGoal(4.0);
        io.positionRotations = 4.0;
        motor.periodic();

        setEnabled(false);
        io.positionRotations = 0.5;   // it sank while nobody was holding it
        motor.periodic();
        setEnabled(true);
        motor.periodic();
        motor.hold();

        assertEquals(0.5, io.goalRotations, 1e-9);
    }

    @Test
    void inTestModeNothingHoldsByItself() {
        motor.setGoal(3.0);
        motor.hold();
        assertEquals(3.0, io.goalRotations, 1e-9);

        DriverStationSim.setTest(true);
        DriverStationSim.notifyNewData();
        io.volts = 5.0;
        motor.hold();
        assertEquals(0.0, io.volts, 1e-9);   // plain volts, and none of them
    }

    @Test
    void aSilentMotorRaisesTheAlert() {
        assertFalse(motor.isMotorSilentAlertOn());

        io.connected = false;
        motor.periodic();
        assertTrue(motor.isMotorSilentAlertOn());
    }

    @Test
    void anArmFeelsGravityByItsCosine() {
        assertEquals(0.33, Gravity.COSINE.volts(0.33, 0.0), 1e-9);              // level: all of it
        assertEquals(0.165, Gravity.COSINE.volts(0.33, 60.0 / 360.0), 1e-9);    // at 60 degrees: half
        assertEquals(0.0, Gravity.COSINE.volts(0.33, 0.25), 1e-9);              // straight up: nothing
        assertEquals(0.25, Gravity.CONSTANT.volts(0.25, 6.0), 1e-9);            // an elevator: the same everywhere
    }
}
```

### The elevator: five tests

These run on the pretend elevator, with its weight and its friction. In `src/test/java/frc/robot/subsystems/elevator`:

```java
package frc.robot.subsystems.elevator;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.first.hal.HAL;
import edu.wpi.first.wpilibj.simulation.DriverStationSim;
import edu.wpi.first.wpilibj.simulation.SimHooks;
import edu.wpi.first.wpilibj2.command.CommandScheduler;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The pretend elevator, with real weight and friction (Section 35.14). */
class ElevatorTest {
    private static final double LOOP_SECONDS = 0.02;

    private ElevatorIOSim io;
    private Elevator elevator;

    @BeforeEach
    void setUp() {
        HAL.initialize(500, 0);
        SimHooks.pauseTiming();
        DriverStationSim.setEnabled(true);
        DriverStationSim.notifyNewData();
        build(0.0);
    }

    @AfterEach
    void tearDown() {
        CommandScheduler.getInstance().cancelAll();
        CommandScheduler.getInstance().unregisterAllSubsystems();
        DriverStationSim.resetData();
        DriverStationSim.notifyNewData();
        SimHooks.resumeTiming();
    }

    /** An elevator whose carriage really is this high when it is switched on. */
    private void build(double startMeters) {
        CommandScheduler.getInstance().unregisterAllSubsystems();
        io = new ElevatorIOSim(startMeters);
        elevator = new Elevator(io);
    }

    private static void runFor(double seconds) {
        for (int loop = 0; loop < Math.round(seconds / LOOP_SECONDS); loop++) {
            CommandScheduler.getInstance().run();
            SimHooks.stepTiming(LOOP_SECONDS);
        }
    }

    private void home() {
        CommandScheduler.getInstance().schedule(elevator.home());
        runFor(6.0);
        assertTrue(elevator.isHomed());
    }

    @Test
    void untilItIsHomedItGoesNowhere() {
        runFor(0.1);
        CommandScheduler.getInstance().schedule(elevator.run(() -> elevator.setGoalMeters(0.8)));   // it keeps asking
        runFor(1.0);

        assertFalse(elevator.isHomed());
        assertEquals(0.0, io.getTrueMeters(), 0.001);
    }

    @Test
    void switchedOnInTheWrongPlaceItStillFindsTheBottom() {
        build(0.4);   // somebody left it 40 cm up, and it believes that this is zero
        runFor(0.1);
        assertEquals(0.0, elevator.getHeightMeters(), 0.05);

        home();

        assertEquals(0.0, io.getTrueMeters(), 0.001);
        assertEquals(0.0, elevator.getHeightMeters(), 0.001);
    }

    @Test
    void eightyCentimetersTakeAsLongAsTheHandMathSays() {
        home();
        elevator.setGoalMeters(0.8);

        // Section 35.4: 1.3 seconds. A little before that it is still on its way, and a little after, it is there.
        runFor(1.1);
        assertFalse(elevator.isNear(0.8));
        runFor(0.3);
        assertTrue(elevator.isNear(0.8));
    }

    @Test
    void itHoldsItsHeightAndDoesNotSink() {
        home();
        elevator.setGoalMeters(0.5);
        runFor(5.0);

        assertEquals(0.5, io.getTrueMeters(), 0.005);
    }

    @Test
    void theHandMathAgreesWithTheAnswerKey() {
        // 6 kg on a drum of 0.14 m per turn, through 9:1 gears (Section 35.3).
        assertEquals(ElevatorConstants.KG_VOLTS, io.trueGravityVolts(), 0.01);
    }
}
```

`getTrueMeters()` asks the simulator, not the subsystem. That is the only way to catch an elevator that is **sure** of a wrong height. Look at `untilItIsHomedItGoesNowhere`, too. It uses a command that asks in every loop. Our first version asked only once, and it stayed green when we took the protection out, because the default command had already put the volts back to zero.

### The arm: three tests

```java
package frc.robot.subsystems.arm;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import edu.wpi.first.hal.HAL;
import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.wpilibj.simulation.DriverStationSim;
import edu.wpi.first.wpilibj.simulation.SimHooks;
import edu.wpi.first.wpilibj2.command.CommandScheduler;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The pretend arm, with real weight and friction (Section 35.14). */
class ArmTest {
    private static final double LOOP_SECONDS = 0.02;

    private ArmIOSim io;
    private Arm arm;

    @BeforeEach
    void setUp() {
        HAL.initialize(500, 0);
        SimHooks.pauseTiming();
        DriverStationSim.setEnabled(true);
        DriverStationSim.notifyNewData();
        io = new ArmIOSim(Rotation2d.kZero);
        arm = new Arm(io);
        runFor(LOOP_SECONDS);
    }

    @AfterEach
    void tearDown() {
        CommandScheduler.getInstance().cancelAll();
        CommandScheduler.getInstance().unregisterAllSubsystems();
        DriverStationSim.resetData();
        DriverStationSim.notifyNewData();
        SimHooks.resumeTiming();
    }

    private static void runFor(double seconds) {
        for (int loop = 0; loop < Math.round(seconds / LOOP_SECONDS); loop++) {
            CommandScheduler.getInstance().run();
            SimHooks.stepTiming(LOOP_SECONDS);
        }
    }

    @Test
    void theHandMathAgreesWithTheAnswerKey() {
        // Level, where the pull is the strongest: 4 kg at 0.3 m, through 60:1 gears (Section 35.3).
        assertEquals(ArmConstants.KG_VOLTS, io.trueGravityVolts(), 0.01);
    }

    @Test
    void itHoldsStillWhereGravityPullsTheHardest() {
        arm.setGoal(Rotation2d.kZero);
        runFor(5.0);

        assertEquals(0.0, arm.getAngle().getDegrees(), 1.0);
    }

    @Test
    void itSwingsAllTheWayUpAndStopsThere() {
        arm.setGoal(Rotation2d.kCCW_90deg);
        runFor(0.4);
        assertFalse(arm.isNear(Rotation2d.kCCW_90deg));

        // Section 35.4's formula: 0.25 / 0.5 + 0.5 / 1.5 = 0.83 s.
        runFor(0.6);
        assertEquals(90.0, arm.getAngle().getDegrees(), 1.0);
    }
}
```

### The scale: three tests

```java
package frc.robot.subsystems.mechanism;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import edu.wpi.first.hal.HAL;
import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.wpilibj.simulation.DriverStationSim;
import edu.wpi.first.wpilibj.simulation.SimHooks;
import edu.wpi.first.wpilibj2.command.CommandScheduler;
import edu.wpi.first.wpilibj2.command.Subsystem;
import frc.robot.subsystems.arm.ArmConstants;
import frc.robot.subsystems.arm.ArmIOSim;
import frc.robot.subsystems.elevator.ElevatorConstants;
import frc.robot.subsystems.elevator.ElevatorIOSim;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Can the measuring command find what the simulator hides? (Section 35.9) */
class MeasureGravityTest {
    private static final double LOOP_SECONDS = 0.02;

    @BeforeEach
    void setUp() {
        HAL.initialize(500, 0);
        SimHooks.pauseTiming();
        DriverStationSim.setEnabled(true);
        DriverStationSim.notifyNewData();
    }

    @AfterEach
    void tearDown() {
        CommandScheduler.getInstance().cancelAll();
        DriverStationSim.resetData();
        DriverStationSim.notifyNewData();
        SimHooks.resumeTiming();
    }

    /** Run the command to its end, on a motor that no real subsystem owns. */
    private static MeasureGravity.Result measure(PositionIO io, PositionConfig config) {
        PositionMotor motor = new PositionMotor(io, config);
        MeasureGravity command = new MeasureGravity(motor, new Subsystem() {});
        motor.periodic();
        CommandScheduler.getInstance().schedule(command);
        for (int loop = 0; loop < 1000; loop++) {   // 20 seconds at most
            motor.periodic();
            CommandScheduler.getInstance().run();
            SimHooks.stepTiming(LOOP_SECONDS);
        }
        assertFalse(command.isScheduled(), "it should be finished");
        return command.getResult();
    }

    @Test
    void gravityAndFrictionComeOutOfTwoReadings() {
        // Section 35.3: it starts to rise at 0.35 volts, and starts to sink at 0.15.
        MeasureGravity.Result result = MeasureGravity.solve(0.35, 0.15, 1.0);

        assertEquals(0.25, result.kG(), 1e-9);
        assertEquals(0.10, result.kS(), 1e-9);
    }

    @Test
    void itFindsTheElevatorsAnswerKey() {
        MeasureGravity.Result result = measure(new ElevatorIOSim(0.0), ElevatorConstants.CONFIG);

        assertEquals(ElevatorConstants.KG_VOLTS, result.kG(), 0.01);
        assertEquals(ElevatorConstants.GAINS.kS(), result.kS(), 0.01);
    }

    @Test
    void itFindsTheArmsAnswerKeyFromAnArmThatHangsDown() {
        MeasureGravity.Result result = measure(new ArmIOSim(Rotation2d.fromDegrees(-25.0)), ArmConstants.CONFIG);

        assertEquals(ArmConstants.KG_VOLTS, result.kG(), 0.01);
        assertEquals(ArmConstants.GAINS.kS(), result.kS(), 0.01);
    }
}
```

### The intake: two tests

```java
package frc.robot.subsystems.intake;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.first.hal.HAL;
import edu.wpi.first.wpilibj.simulation.DriverStationSim;
import edu.wpi.first.wpilibj.simulation.SimHooks;
import edu.wpi.first.wpilibj2.command.Command;
import edu.wpi.first.wpilibj2.command.CommandScheduler;
import frc.robot.subsystems.intake.Intake.State;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The intake's four states, and what moves it from one to the next (Section 35.10). */
class IntakeTest {
    private static final double LOOP_SECONDS = 0.02;

    private boolean atFloor = false;
    private Intake intake;

    @BeforeEach
    void setUp() {
        HAL.initialize(500, 0);
        SimHooks.pauseTiming();
        DriverStationSim.setEnabled(true);
        DriverStationSim.notifyNewData();
        intake = new Intake(new IntakeIOSim(() -> atFloor));
    }

    @AfterEach
    void tearDown() {
        CommandScheduler.getInstance().cancelAll();
        CommandScheduler.getInstance().unregisterAllSubsystems();
        DriverStationSim.resetData();
        DriverStationSim.notifyNewData();
        SimHooks.resumeTiming();
    }

    private static void runFor(double seconds) {
        for (int loop = 0; loop < Math.round(seconds / LOOP_SECONDS); loop++) {
            CommandScheduler.getInstance().run();
            SimHooks.stepTiming(LOOP_SECONDS);
        }
    }

    @Test
    void onePieceGoesThroughAllFourStates() {
        runFor(0.1);
        assertEquals(State.EMPTY, intake.getState());

        atFloor = true;
        CommandScheduler.getInstance().schedule(intake.takeIn());
        runFor(0.1);
        assertEquals(State.TAKING_IN, intake.getState());

        runFor(1.0);
        assertTrue(intake.hasPiece());
        assertEquals(State.HOLDING, intake.getState());

        atFloor = false;
        Command eject = intake.eject();
        CommandScheduler.getInstance().schedule(eject);
        runFor(0.1);
        assertEquals(State.EJECTING, intake.getState());

        runFor(1.0);
        assertFalse(eject.isScheduled());
        assertFalse(intake.hasPiece());
        assertEquals(State.EMPTY, intake.getState());
    }

    @Test
    void awayFromTheFloorThereIsNothingToTakeIn() {
        Command takeIn = intake.takeIn();
        CommandScheduler.getInstance().schedule(takeIn);
        runFor(2.0);

        assertFalse(intake.hasPiece());
        assertTrue(takeIn.isScheduled(), "it keeps trying until somebody lets go of the button");
    }
}
```

### The superstructure: four tests

In `src/test/java/frc/robot/superstructure`. The first two ask `decide` on paper. The last two run both machines, and check the rule in **every loop**, not only at the end:

```java
package frc.robot.superstructure;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.first.hal.HAL;
import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.wpilibj.simulation.DriverStationSim;
import edu.wpi.first.wpilibj.simulation.SimHooks;
import edu.wpi.first.wpilibj2.command.CommandScheduler;
import frc.robot.subsystems.arm.Arm;
import frc.robot.subsystems.arm.ArmIOSim;
import frc.robot.subsystems.elevator.Elevator;
import frc.robot.subsystems.elevator.ElevatorIOSim;
import frc.robot.superstructure.Superstructure.Step;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The one rule of Section 35.11: the elevator travels only while the arm is tucked. */
class SuperstructureTest {
    private static final double LOOP_SECONDS = 0.02;
    private static final Rotation2d OUT = Rotation2d.fromDegrees(35.0);

    private Elevator elevator;
    private Arm arm;
    private Superstructure superstructure;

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

    /** Run the robot, and check the rule in every single loop. */
    private void runAndCheckTheRule(double seconds) {
        for (int loop = 0; loop < Math.round(seconds / LOOP_SECONDS); loop++) {
            double heightBefore = elevator.getHeightMeters();
            CommandScheduler.getInstance().run();
            SimHooks.stepTiming(LOOP_SECONDS);

            double metersPerSecond = (elevator.getHeightMeters() - heightBefore) / LOOP_SECONDS;
            boolean travels = Math.abs(metersPerSecond) > 0.25;
            boolean tucked = arm.getAngle().getDegrees() > 75.0;
            assertTrue(!travels || tucked, "the elevator travels with the arm at " + arm.getAngle().getDegrees());
        }
    }

    @Test
    void theArmGetsOutOfTheWayBeforeTheElevatorTravels() {
        // From LOW (0.30 m, arm out) to HIGH (0.95 m, arm out).
        assertEquals(new Step(0.30, Superstructure.TUCKED), Superstructure.decide(Goal.HIGH, false, 0.30, OUT));
        assertEquals(
            new Step(0.95, Superstructure.TUCKED),
            Superstructure.decide(Goal.HIGH, false, 0.30, Rotation2d.fromDegrees(85.0)));
        assertEquals(new Step(0.95, OUT), Superstructure.decide(Goal.HIGH, true, 0.95, Rotation2d.fromDegrees(85.0)));
    }

    @Test
    void atTheRightHeightOnlyTheArmMoves() {
        // FLOOR and STOW are at the same height: no need to tuck first.
        assertEquals(
            new Step(0.0, Goal.FLOOR.armAngle()), Superstructure.decide(Goal.FLOOR, true, 0.0, Rotation2d.kZero));
    }

    @Test
    void theFirstGoalOfTheDayHomesTheElevatorFirst() {
        CommandScheduler.getInstance().schedule(superstructure.goTo(Goal.HIGH));
        runAndCheckTheRule(5.0);

        assertTrue(elevator.isHomed());
        assertTrue(superstructure.isAt(Goal.HIGH));
        assertTrue(superstructure.isTall());
    }

    @Test
    void changingYourMindOnTheWayIsSafe() {
        CommandScheduler.getInstance().schedule(superstructure.goTo(Goal.LOW));
        runAndCheckTheRule(4.0);
        assertTrue(superstructure.isAt(Goal.LOW));

        // Each new command interrupts the one before it, at a bad moment.
        CommandScheduler.getInstance().schedule(superstructure.goTo(Goal.HIGH));
        runAndCheckTheRule(0.7);
        CommandScheduler.getInstance().schedule(superstructure.goTo(Goal.FLOOR));
        runAndCheckTheRule(0.4);
        CommandScheduler.getInstance().schedule(superstructure.goTo(Goal.LOW));
        runAndCheckTheRule(4.0);
        assertTrue(superstructure.isAt(Goal.LOW));
    }
}
```

### The whole robot: one test

`PickUpTest.java`, next to `PathFollowingTest`:

```java
package frc.robot;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.pathplanner.lib.auto.AutoBuilder;
import com.pathplanner.lib.auto.NamedCommands;
import edu.wpi.first.hal.HAL;
import edu.wpi.first.wpilibj.simulation.DriverStationSim;
import edu.wpi.first.wpilibj.simulation.RoboRioSim;
import edu.wpi.first.wpilibj.simulation.SimHooks;
import edu.wpi.first.wpilibj2.command.Command;
import edu.wpi.first.wpilibj2.command.CommandScheduler;
import frc.robot.Constants.RobotMode;
import frc.robot.subsystems.intake.Intake.State;
import frc.robot.superstructure.Goal;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The whole robot picks up a game piece (Section 35.11). */
class PickUpTest {
    private static final double LOOP_SECONDS = 0.02;

    @BeforeEach
    void setUp() {
        HAL.initialize(500, 0);
        SimHooks.pauseTiming();
        DriverStationSim.setEnabled(true);
        DriverStationSim.notifyNewData();
    }

    @AfterEach
    void tearDown() {
        CommandScheduler.getInstance().cancelAll();
        CommandScheduler.getInstance().unregisterAllSubsystems();
        CommandScheduler.getInstance().getDefaultButtonLoop().clear();
        AutoBuilder.resetForTesting();
        NamedCommands.clearAll();
        DriverStationSim.resetData();
        DriverStationSim.notifyNewData();
        RoboRioSim.resetData();
        SimHooks.resumeTiming();
    }

    @Test
    void itReachesDownTakesAPieceAndFoldsUpAgain() {
        RobotContainer robotContainer = new RobotContainer(RobotMode.SIM);
        Command pickUp = robotContainer.pickUp();
        CommandScheduler.getInstance().schedule(pickUp);

        double seconds = 0.0;
        while (seconds < 10.0 && (seconds == 0.0 || pickUp.isScheduled())) {
            CommandScheduler.getInstance().run();
            SimHooks.stepTiming(LOOP_SECONDS);
            seconds += LOOP_SECONDS;
        }

        assertFalse(pickUp.isScheduled(), "it should be finished");
        assertTrue(robotContainer.getSuperstructure().isAt(Goal.STOW));
        assertTrue(robotContainer.getIntake().hasPiece());
        assertEquals(State.HOLDING, robotContainer.getIntake().getState());
    }
}
```

### Make them fail

Break each of these, see which test notices, and put it back:

1. In `PositionMotor.periodic()`, delete the line that lets the goal follow the position.
2. In `ArmConstants`, set `KG_VOLTS` to 0. Does the arm's holding test notice? Why not? (Work out 0.33 volts divided by a kP of 100.)
3. In `ArmConstants`, change `Gravity.COSINE` to `Gravity.CONSTANT`.
4. In `Superstructure.decide`, let the last `return` send the elevator to `goal.heightMeters()` instead of `elevatorHeading`.
5. In `Elevator.setGoalMeters`, take out `if (homed)`.
6. In `RobotContainer.pickUp()`, delete `.deadlineFor(intake.keepOrRest())`.
7. In `IntakeIOTalonFX`, delete the `!` in front of `beam.get()`.

Numbers 1, 5, and 6 turn exactly one test red. Numbers 2, 3, and 4 turn two. And number 7? **All 93 stay green.** The real robot would believe that it is full when it is empty. It would fold up its arm the moment you ask it to pick something up. And no test on a laptop can know that, because no test uses the real sensor. That is why Section 35.13 has a Step 2.

Push, and open a pull request from `mechanisms` into `main`. The reviewer checks: every `EXAMPLE` number is either replaced or marked as not measured yet; the elevator cannot go anywhere before it is homed; nothing outside `Superstructure` sets a goal for the elevator or the arm; the operator's table matches the bindings; no `new PositionIO() {}` is left where a real one belongs (the ones for REPLAY stay); and GitHub is green.

---

## 35.15 What You Built

- **A new robot's repository**, with the old robot's history and a line back to it.
- **One class for every motor with a place to be**, and two mechanisms that use it. The third one will cost you an evening.
- **Gravity, worked out on paper**, then measured by the robot itself, and the two agree.
- **An elevator that knows what it does not know**, and finds the bottom before it goes up.
- **An intake** with four states and one sensor.
- **A superstructure** that follows one rule in every loop, so nobody can press the buttons in the wrong order.
- **A second seat** for an operator.
- **Ninety-three tests.**

> **What comes next**
>
> The robot can drive a path by itself, and it can score by itself. But not yet at the same time. In Chapter 36, the paths and the mechanisms meet: the arm comes up while the robot is still on its way.

---

## Chapter Summary

> **What you learned in Chapter 35**
>
> * Most mechanisms either have a **place to be** (elevator, arm, wrist) or they **spin** (rollers). Write each kind once.
> * Gravity never rests. **kG** is the volts that hold a mechanism still. For an arm, it is multiplied by the **cosine** of the angle, and 0 must mean level.
> * Rising takes kG + kS, and sinking takes kG - kS. The average is gravity, and half of the gap is friction.
> * A **motion profile** moves the setpoint smoothly to the goal. Time = distance / speed + speed / acceleration, as long as it reaches its top speed. On a Talon FX, this is **Motion Magic**.
> * A motor's own encoder does not know where it started. **Home** it, and refuse to move until that is done.
> * While the robot is disabled, let the goal follow the mechanism. Then enabling never makes it jump.
> * A **superstructure** decides for several mechanisms together. Decide again in every loop, from what the robot looks like now.
> * A command group owns its subsystems the whole time, so their default commands wait. Say what each one does until the end.
> * New Java: an **abstract class** with holes for its children to fill, `protected` and `final` methods, enums that have methods and carry values, and `yield`.

---

## Exercises

### Practice

**1. Weigh it.** Work out kG by hand. The motor is always a Kraken X60 (7.09 Newton-meters at 12 volts). The first row is done.

| Mechanism | Weight | Drum radius, or middle of the arm | Gears | kG |
|---|---|---|---|---|
| Elevator | 6 kg | 0.0223 m | 9 to 1 | 0.25 V |
| Elevator, with a 3 kg game piece | 9 kg | 0.0223 m | 9 to 1 | |
| Heavy elevator | 12 kg | 0.0223 m | 6 to 1 | |
| Wrist | 2 kg | 0.15 m | 25 to 1 | |

How many volts does the wrist need at 45 degrees? And straight down, at -90?

**2. How long?** The elevator may go 1.0 meter per second and gain 2.0 meters per second in each second. How long do these trips take? Which ones are triangles?

1. From 0 to 0.95 meters
2. From 0.95 to 0.30 meters
3. From 0.30 to 0.40 meters

Somebody doubles the top speed to 2.0 meters per second, and hopes that trip 1 takes half as long. Work it out. Which number should they have changed? And can this elevator do 2.0 at all?

**3. What does the rule say?** For each row, write down where `decide` sends the elevator and the arm. The first row is done.

| Goal | Elevator is at | Elevator is heading for | Arm is at | Elevator goes to | Arm goes to |
|---|---|---|---|---|---|
| HIGH | 0.00 | 0.00 | 35 | 0.00 | 90 |
| HIGH | 0.00 | 0.00 | 88 | | |
| HIGH | 0.95 | 0.95 | 88 | | |
| LOW | 0.60 | 0.95 | 90 | | |
| FLOOR | 0.95 | 0.95 | 35 | | |
| FLOOR | 0.00 | 0.00 | 90 | | |

**4. A goal in the middle.** The game has a goal at 1.20 meters (Section 35.11). Add `MIDDLE` to `Goal`, bind it to the operator's **B** in Teleop, and add it to the table in the comment. How many other files had to change? Then write a test: from stow, `goTo(Goal.MIDDLE)` arrives within 3 seconds, homing included.

**5. A turret.** A turret turns the intake left and right. It has a place to be, and gravity does not care about it. Write `TurretIOSim`, a third child of `PositionIOSim`, with WPILib's `DCMotorSim`, as in `IntakeIOSim`. Make a `PositionConfig` with a kG of 0, a gear ratio of 40 to 1, and a travel from -0.5 to 0.5 rotations. Which of the five holes was the easiest to fill? Test that it reaches a quarter turn, and holds it.

**6. WPILib's version.** WPILib has the classes `ElevatorFeedforward` and `ArmFeedforward`. Work out by hand how many volts our elevator needs to **rise** at 1.0 meter per second, and to **sink** at 1.0 meter per second. Then check it in a test with `new ElevatorFeedforward(0.1, 0.25, 7.7)` and its method `calculate`. Do the same for the arm, standing still at 60 degrees. Read the Javadoc first: which unit does `ArmFeedforward` want for the angle?

### Build (Competition Bot)

Give the Competition Bot something to do.

1. Make the new repository, with two remotes, and copy the table of facts into `docs/robot.md` (Section 35.2, Steps 1 and 2).
2. On branch `mechanisms`: move the shared helpers, and commit. Still **69 tests** (Step 3).
3. `PositionConfig`, `PositionIO`, `PositionMotor`, the elevator, the arm, and the real Kraken (Sections 35.5 to 35.7).
4. The pretend machines, and the scale (Sections 35.8 and 35.9). **86 tests.**
5. The intake (Section 35.10). **88 tests.**
6. The superstructure, the second controller, and `pickUp` (Section 35.11). **93 tests, all green.**
7. In the simulator: home, HIGH, pick up, change your mind, and disable (Section 35.12).
8. On the robot, if you have one: Section 35.13, Steps 1 to 8, in that order. Put all of its tables on the fact sheet.
9. Open the pull request, have it reviewed against Section 35.14's checklist, wait for green, and merge.

When an operator who has never read the code can press any button at any time and nothing bad happens, you are done.

> **Checkpoint**
>
> Stuck, or did the build stop working and you cannot find why? Ask your mentor for the **Chapter 35 checkpoint**: a known-good copy of the project at the end of this chapter. Do not copy it over your work. Compare it with yours, file by file (in VS Code, right-click a file and choose **Select for Compare**, then right-click yours and choose **Compare with Selected**), find the difference, and fix your own code. Then commit as usual. Every weight, length, and CAN ID in the checkpoint is an example. **Yours belong to your robot.**

### Reflect

Answer in 2 to 3 sentences each, and add your answers to `reflections.md`:

1. Why does an elevator need volts to stand still, while a steering motor does not?
2. The arm's zero must be level. What goes wrong if zero is straight up instead, and the code still uses the cosine?
3. The elevator refuses every goal until it is homed. Describe what could happen without that rule, if somebody switches the robot on with the carriage halfway up.
4. Why does `decide` look at the robot in every loop, instead of following a list of steps? Give an example with two button presses.
5. `ElevatorIOSim` extends `PositionIOSim`, but `Elevator` does not extend `PositionMotor`. Explain both choices with "is a" and "has a."
6. In "Make them fail," number 7 broke the real robot, and every test stayed green. What does a green check on GitHub promise, and what does it not?

If any answer feels shaky, re-read Sections 35.3, 35.6, 35.8, and 35.11.

### Git

This robot has two remotes. Use the second one. In your **Mini Swerve** repository, make a small, honest improvement to the drivetrain, such as a better comment or a clearer name in `DriveWithSticks`. Commit it, merge it into `main`, and push. Then, in the **Competition Bot**:

```bash
git fetch mini-swerve
git log --oneline --no-merges main..mini-swerve/main
```

The second command lists what the Mini Swerve has and this robot does not. Pick your commit out of the list, and copy it over:

```bash
git checkout -b drive-fix
git cherry-pick <the commit's hash>
```

`git cherry-pick` takes one commit from anywhere, and makes the same change here. Build, run the tests, and look at `git log`: it has the same message, but a new hash. Why not `git merge mini-swerve/main`? Write one sentence about what else would come along in a year from now.

### Collab: Two Seats

A driver and an operator, in the simulator. (With one controller, take turns: one person calls the button, and the other presses it.)

1. **Agree on words.** The driver says "ready," the operator says "up," "in," or "stowed." Nobody says "okay," because it can mean anything.
2. **Drive a round.** Pick up, drive to the other side, score HIGH, and stow. Three times, with a stopwatch.
3. **Swap seats.** Three more.
4. **Then break it.** One person tries to make the elevator travel with the arm out, using any buttons at all. The other one watches the orange sticks. Five minutes.
5. Together, find one binding that you would change, and write down why. Which button did somebody press by accident?

Then pair up on the pull request: the one who wrote the least of `Superstructure` explains `decide` to the reviewer.

### Explore

- **Two motors, one elevator.** Many elevators have two Krakens on one gearbox. Read about Phoenix 6's `Follower` request. What would change in `PositionConfig`? What happens to kG, and what must be true about the two motors' directions?
- **A shooter.** A flywheel has a **speed** to be at. Look at WPILib's `FlywheelSim` and Section 33.4's `VelocityVoltage`. Which part of `PositionMotor` would you keep for a `SpeedMotor`?
- **Swing while you arrive.** Our arm waits until the elevator is there. Strong teams start the swing a little earlier. Change `decide` so that the arm may swing out during the last 10 centimeters. How much time do you win? What could go wrong?
- **A softer start.** Motion Magic has a third number, the **jerk**, which rounds the corners of the trapezoid. Read about it in CTRE's documentation. When would you want it?
- **Watch a robot, not a match.** Find a team's reveal video, and play it at quarter speed. In which order do its mechanisms move? Can you write its rule in one sentence?

---

> **Additional Resources**
>
> * **WPILib: Tuning a Vertical Elevator**: [docs.wpilib.org](https://docs.wpilib.org/en/stable/docs/software/advanced-controls/introduction/tuning-elevator.html) a pretend elevator in your browser. Move the gains, and watch what it does
> * **WPILib: Tuning a Vertical Arm**: [docs.wpilib.org](https://docs.wpilib.org/en/stable/docs/software/advanced-controls/introduction/tuning-vertical-arm.html) the same for an arm, cosine included
> * **WPILib: Trapezoidal Motion Profiles**: [docs.wpilib.org](https://docs.wpilib.org/en/stable/docs/software/advanced-controls/controllers/trapezoidal-profiles.html) the classes behind our pretend Talon FX
> * **WPILib: Feedforward Control**: [docs.wpilib.org](https://docs.wpilib.org/en/stable/docs/software/advanced-controls/controllers/feedforward.html) `ElevatorFeedforward` and `ArmFeedforward`, for Practice 6
> * **WPILib: Physics Simulation**: [docs.wpilib.org](https://docs.wpilib.org/en/stable/docs/software/wpilib-tools/robot-simulation/physics-sim.html) `ElevatorSim`, `SingleJointedArmSim`, `FlywheelSim`, and friends
> * **CTRE: Motion Magic**: [v6.docs.ctr-electronics.com](https://v6.docs.ctr-electronics.com/en/stable/docs/api-reference/device-specific/talonfx/motion-magic.html) the profile inside the motor controller, and its jerk setting
> * **CTRE: Closed-Loop Overview**: [v6.docs.ctr-electronics.com](https://v6.docs.ctr-electronics.com/en/stable/docs/api-reference/device-specific/talonfx/closed-loop-requests.html) what each gain in a slot means, with both kinds of gravity
> * **AdvantageScope: Mechanism tab**: [docs.advantagescope.org](https://docs.advantagescope.org/tab-reference/mechanism/) how to show the stick drawing
> * **ReCalc**: [github.com/tervay/recalc](https://github.com/tervay/recalc) a free calculator for FRC mechanisms. Check your kG and your top speed against it

---

*Next up, Chapter 36: Full Field Auto Routines. The robot can drive by itself, and it can score by itself. Next, it does both at once, with nobody at the sticks.*

# Chapter 33: SysId on the Mini Swerve

In Chapter 32, the Mini Swerve drove a path by itself and came home. You kept a table of how far it strayed from the plan, and you were told to hold on to it.

That robot has been driving on a guess. Back in Chapter 29, you worked out that one meter per second should take about 3.87 volts. You never measured it. You read a motor's data sheet, did some gear math, and got a number for a motor with no friction, in no robot, on no carpet. Then, in Chapter 30, you drove on the real carpet and wrote down that the robot was slower than you asked for.

In Chapter 16, you met the cure on the Explorer: **SysId**. You let the robot drive four short tests, and the data told you what it takes to move **that** robot. In this chapter, you do it again on real brushless motors, with real volts, and this time you do it twice: once for the wheels that roll, and once for the motors that steer.

Then you give the motors a bigger job. Until now, the roboRIO has worked out the volts for eight motors, fifty times a second. Every Talon FX has a small computer inside it that can do the same work a thousand times a second. You will move the control loops there, and `Module` will get **shorter**.

By the end of this chapter, your team will have:

- a hand-worked **kS** and **kV**, from two speeds and one subtraction,
- a drive that asks its motors for a **speed** and an **angle**, instead of volts,
- a simulated robot with friction, and an answer key you can test SysId against,
- eight SysId tests on the D-pad that stop by themselves inside two meters,
- measured gains for **your** robot on the fact sheet and in the code,
- a before and after table for `Out And Back`,
- and fifty-three green tests.

On the Java side, you will write a record that does its own work. It refuses bad numbers, and it can convert itself from meters to rotations.

> **Read this before anyone enables**
>
> A SysId test does not look where it is going. It puts volts on the motors until time runs out or you let go. The rules for running one on a real robot are in Section 33.7. Until your team gets there, everything happens in the simulator.

> **How to split this chapter**
>
> Four meetings.
>
> | Meeting | Sections | Where | Ends with |
> |---|---|---|---|
> | 1 | 33.1 to 33.4 | Anywhere: hand math and Java, no robot | Your worked examples in `reflections.md` |
> | 2 | 33.5 and 33.10 | Laptop | Motors that run their own loops, and the tests |
> | 3 | 33.6 | Laptop, in the simulator and the SysId app | The answer key, found by measuring |
> | 4 | 33.7 to 33.9 | The robot, on blocks and then on the floor | Your robot's own gains, and the new table |

---

## 33.1 What the Data Sheet Cannot Know

A data sheet describes a motor alone on a test bench. Your motor is not alone. It turns gears that rub, a wheel that flexes, and a robot that presses that wheel into a carpet.

The Mini Swerve has shown you three signs of this already:

| What you saw | Where | What it really was |
|---|---|---|
| The robot drives slower than you ask on carpet | Section 30.9, Step 7 | No kS in the feedforward, and nobody checking the speed |
| A steered wheel stops a few degrees short | Section 29.9 | Friction holds it, and a small error makes too few volts to break free |
| The robot lags behind its ghost while cruising | Section 32.9 | The feedforward is too small, so the pose has to fall behind before P helps |

They are all the same story. **Something pushes back, and the code does not know about it.**

How much does it matter? Suppose friction takes 0.2 volts, which is a small amount. You ask for a slow 0.3 meters per second. The old code sends 0.3 × 3.87 = 1.16 volts. Friction eats 0.2 of them, and 0.96 are left to turn the wheel. The wheel rolls at about 0.25 meters per second. That is **17 percent** too slow.

Now ask for 1.0 meter per second. The code sends 3.87 volts, friction eats the same 0.2, and the wheel reaches about 0.95. That is only 5 percent too slow.

So friction hurts most when you go slowly. And going slowly is exactly what a robot does at the end of a path, or in front of a scoring target, where you care the most.

> **Check yourself**
>
> A teammate says, "The robot is 5 percent slow at full stick, so let us multiply kV by 1.05 and be done." What happens at 0.3 meters per second? (Answer at the end of this section.)

### Two cures, working together

You know both of them from Section 16.1:

- **Feedforward predicts.** Measure what the wheel really needs, and send that from the start.
- **Feedback reacts.** Measure how fast the wheel is really rolling, and correct what is left.

On the drive motors, the Mini Swerve has had a poor feedforward and no feedback at all. By the end of this chapter, it has a good version of both.

> **Answer**
>
> At 0.3, the code would send 0.3 × 3.87 × 1.05, which is about 1.22 volts. Friction still takes 0.2, so the wheel rolls at about 0.26 instead of 0.25. It is still much too slow. Friction does not grow with speed, so you cannot fix it with a number that is **multiplied** by speed. It needs a number that is **added**. That number is kS.

---

## 33.2 Two Speeds, Two Numbers

SysId fits its numbers to hundreds of measurements. Before you trust an app with that, do it once by hand. Two measurements are enough.

Here is Section 16.2's equation again:

```
volts = kS + kV × speed + kA × acceleration
```

- **kS** is the volts that friction takes.
- **kV** is the volts for each meter per second of speed.
- **kA** is the extra volts while you are speeding up.

When a wheel rolls at a **steady** speed, its acceleration is zero, and the last part disappears:

```
volts = kS + kV × speed
```

That is a straight line. Two points are enough to draw a line, and enough to find both numbers.

### A worked example

Suppose you give the drive motors 2 volts, wait until the speed stops changing, and read it. Then you do the same at 4 volts. (These numbers are an example, from the simulator you will build in Section 33.5.)

| Volts | Steady speed (m/s) |
|---|---|
| 2.0 | 0.468 |
| 4.0 | 0.987 |

**First, kV.** Going from the first row to the second, you added 2 volts and gained 0.987 - 0.468 = 0.519 meters per second. So each meter per second costs:

```
kV = 2.0 / 0.519 = 3.85 volts per meter per second
```

**Then, kS.** At 2 volts, the speed explains 3.85 × 0.468 = 1.80 of them. The rest went to friction:

```
kS = 2.0 - 1.80 = 0.20 volts
```

Check it with the second row: 0.20 + 3.85 × 0.987 = 4.0. It works.

Look at what the subtraction did. Friction was in **both** measurements, so when you subtracted one from the other, it canceled out. That is why you need two speeds. With only one, you cannot tell how many volts went to friction and how many to speed.

> **Check yourself**
>
> A different robot rolls at 0.40 m/s on 2 volts and at 0.90 m/s on 4 volts. What are its kS and kV? (Answer at the end of this section.)

### What the numbers buy you

Now you can predict. How many volts does a steady 0.3 meters per second need?

```
0.20 + 3.85 × 0.3 = 1.355 volts
```

The old code sent 1.16. The difference is almost exactly the 0.2 that friction was taking.

You can also turn the equation around. The most a full battery gives is 12 volts, so the top speed is (12 - 0.20) / 3.85, or about 3.06 meters per second.

### Backward, and standing still

Friction always pushes **against** the motion. When the wheel rolls backward, kS has to be negative too. In code, `Math.signum(speed)` gives 1 for forward, -1 for backward, and 0 for standing still, so `kS * Math.signum(speed)` is right all three times.

That last case matters. A robot that is asked to stand still should get no volts at all.

### And kA?

You need kA only while the speed is changing, so two steady speeds cannot show it. SysId finds it from the sudden steps.

Be careful with that number. Your robot is light, and its motors are strong, so it reaches its speed in a few hundredths of a second. At fifty measurements a second, SysId sees only a few points of that. When we added a little realistic noise to a simulated light robot, SysId's math reported nearly **twice** the true kA, while kS and kV came out right. This is Section 16.7's warning again. You will write kA on the fact sheet, and leave it out of the code.

> **Answer**
>
> Adding 2 volts gained 0.50 m/s, so kV = 2 / 0.50 = **4.0**. At 2 volts, speed explains 4.0 × 0.40 = 1.6, so kS = 2 - 1.6 = **0.4**. This robot has twice the friction of the first one.

---

## 33.3 New Java: A Record That Does Its Own Work

Each motor now needs a handful of numbers that belong together: kS, kV, kP, and kD. You know the tool for that. In Chapter 26, you learned that a **record** is a small class that holds values:

```java
public record MotorGains(double kS, double kV, double kP, double kD) {}
```

That one line gives you a constructor and four methods to read the values: `gains.kS()`, `gains.kV()`, and so on. `ModuleConstants` in your `DriveConstants` is a record too.

This time the values come with two problems, and the record can solve both of them.

### Problem 1: bad numbers

You are about to copy numbers out of an app and into code, by hand, at the end of a long meeting. Somebody will type a minus sign that does not belong there.

A negative kP is dangerous. P is supposed to push **toward** the target. With a minus sign, it pushes away. The farther the wheel is from its target, the harder it pushes in the wrong direction, until the motor runs at full power.

A record can check its values when it is made. Write a constructor with **no parameter list**:

```java
public record MotorGains(double kS, double kV, double kP, double kD) {
    public MotorGains {
        if (kS < 0.0 || kV < 0.0 || kP < 0.0 || kD < 0.0) {
            throw new IllegalArgumentException("Gains cannot be negative");
        }
    }
}
```

This is called a **compact constructor**. There are two unusual things about it:

- **No parentheses after the name.** The parameters are already listed at the top of the record, so Java does not make you write them twice.
- **No `this.kS = kS;` lines.** Java fills in the fields by itself, right after your code finishes. Your code only checks.

You used `throw` in Chapter 27. If a gain is negative, the exception stops the constructor, and the bad object is never made. There is no way to have a `MotorGains` with a negative kP. The code that uses one never has to check.

> **When does it stop the program?**
>
> `DRIVE_GAINS` is a `static final` constant, so it is made when the program starts, long before anybody can enable. A typo stops the robot code on the bench, with your message in the console. It can also never get past GitHub, because the tests load the same constants. That is the best moment to find a mistake. Compare it with Chapter 32's missing settings file: there, you **caught** the exception, because a robot can still play a match without its paths. It cannot play one with a motor that pushes the wrong way.

### Problem 2: two kinds of units

Your kV of 3.85 is volts for each **meter** per second. But a Talon FX does not know what a meter is. It counts **rotations**.

Your wheel is 2 inches across, so one rotation rolls it one circumference: π × 0.0508 = 0.1596 meters. One rotation per second is therefore 0.1596 meters per second, and it costs this many volts:

```
3.85 volts per meter per second × 0.1596 meters per rotation = 0.614 volts per rotation per second
```

The same goes for kP and kD. They are also volts **for each** something, and the something changes size.

What about kS? It is 0.20 volts, and it is not "for each" anything. Friction takes the same 0.20 volts, whether you count in meters, rotations, or bananas. **kS does not convert.**

| Gain | Per meter | × 0.1596 | Per rotation |
|---|---|---|---|
| kS | 0.20 V | does not apply | 0.20 V |
| kV | 3.85 | yes | 0.614 |
| kP | 2.0 | yes | 0.319 |

Do this by hand, and one day somebody will convert kS too, or forget kP. So let the record do it.

A record can have methods, like any class. What it cannot do is change: its fields are `final`. So a method that "converts" a record builds a **new** one, and leaves the old one alone:

```java
public MotorGains perRotation(double unitsPerRotation) {
    return new MotorGains(kS, kV * unitsPerRotation, kP * unitsPerRotation, kD * unitsPerRotation);
}
```

You have used this idea many times. `rotation.plus(other)` in WPILib gives you a new `Rotation2d` and does not touch the first one. And the new object goes through the compact constructor as well, so it is checked again, for free.

> **Check yourself**
>
> A teammate writes this, and the robot behaves as if nothing was converted. Why?
>
> ```java
> MotorGains gains = DriveConstants.DRIVE_GAINS;
> gains.perRotation(DriveConstants.WHEEL_CIRCUMFERENCE_METERS);
> driveConfig.Slot0.kV = gains.kV();
> ```
>
> (Answer at the end of this section.)

### The whole record

Here is the finished file. Read it now. You will add it to your project in Section 33.5.

```java
package frc.robot.subsystems.drive;

/**
 * One motor's control numbers (Chapter 33). They belong to one unit of movement, called "unit" below:
 * for the drive wheels it is a meter, for the steering it is a rotation.
 *
 * @param kS volts to overcome friction
 * @param kV volts for every unit per second of speed
 * @param kP volts for every unit of error (for a speed loop: for every unit per second of error)
 * @param kD volts for every unit per second that the error changes (for a speed loop: per second, per second)
 */
public record MotorGains(double kS, double kV, double kP, double kD) {

    /** Runs before the fields are set. A gain below zero pushes the wrong way, so refuse it. */
    public MotorGains {
        if (kS < 0.0 || kV < 0.0 || kP < 0.0 || kD < 0.0) {
            throw new IllegalArgumentException(
                "Gains cannot be negative: kS " + kS + ", kV " + kV + ", kP " + kP + ", kD " + kD);
        }
    }

    /**
     * The same gains, for a motor controller that counts in rotations.
     *
     * @param unitsPerRotation how many units one rotation is, like the wheel's circumference in meters
     */
    public MotorGains perRotation(double unitsPerRotation) {
        // kS is plain volts. It has no unit of movement in it, so there is nothing to convert.
        return new MotorGains(kS, kV * unitsPerRotation, kP * unitsPerRotation, kD * unitsPerRotation);
    }

    /** The volts that should hold this speed: friction, plus kV times the speed (Section 16.2). */
    public double feedforwardVolts(double unitsPerSecond) {
        return kS * Math.signum(unitsPerSecond) + kV * unitsPerSecond;
    }
}
```

There is one more method at the end. `feedforwardVolts` is Section 33.2's equation. The pretend motors use it, and so does one of the tests. The formula lives next to its numbers, so nobody has to write it a second time.

> **Answer**
>
> `perRotation` returned a new record, and the teammate dropped it. `gains` still points at the old one. It should be `MotorGains gains = DriveConstants.DRIVE_GAINS.perRotation(...)`. Java does not warn you about this. If you ever call a method on something that cannot change, and do nothing with the answer, the line does nothing.

---

## 33.4 Moving the Loops Into the Motors

Look at the trip that one steering correction takes today:

1. The CANcoder measures the wheel's angle and sends it over the CAN bus.
2. The roboRIO reads it at the start of its next loop, up to 20 milliseconds later.
3. Your `PIDController` works out the volts.
4. The volts travel back over the CAN bus to the Talon FX.

By the time the motor acts, the measurement is old. And until the next loop, the motor keeps the same volts, even if the wheel has already arrived. That is like steering a bicycle by opening your eyes fifty times a second. It works, but you cannot be quick about it. This delay is why Chapter 29's gains had to stay low.

A Talon FX runs its own loop **1000 times a second**, right next to the motor. The roboRIO only has to say **what** it wants:

| | Until now | From now on |
|---|---|---|
| roboRIO says to the drive motor | "3.87 volts" | "Roll at 1.0 meter per second" |
| roboRIO says to the steer motor | "2.1 volts... now 1.4... now 0.6" | "Point at 90 degrees" |
| Who works out the volts | The roboRIO, 50 times a second | The Talon FX, 1000 times a second |
| Who checks the drive wheel's speed | Nobody | The Talon FX |

The roboRIO still does everything that needs the whole robot: field directions, kinematics, `optimize`, and `cosineScale`. A single motor could not do those, because it knows nothing about the other three wheels.

### Three new words from Phoenix

**`Slot0`** is where a Talon FX keeps its gains. It has room for three sets, called slots. We need one.

**`VelocityVoltage`** is a request, like the `VoltageOut` you know. It says "hold this speed." The Talon FX then sends:

```
kS (with the sign of the speed) + kV × speed + kP × (asked speed - real speed)
```

**`PositionVoltage`** says "go to this position, and hold it."

> **"Position" and "velocity" loops**
>
> In Chapter 15, kP turned a **distance** error into an answer. In `VelocityVoltage`, the error is a **speed**: asked for 1.0, measured 0.95, so the error is 0.05 meters per second. The same P, a different kind of error. That is also why these two loops need such different numbers.

### Which sensor steers?

A Kraken has its own encoder, but at power-on it has no idea where the wheel points. The CANcoder does (Section 29.5). So we tell the steer motor to use the CANcoder for its loop, with one setting: `FeedbackSensorSourceValue.RemoteCANcoder`. "Remote" means that the sensor is a separate device, somewhere else on the CAN bus.

This changes one of your inputs. `steerModuleRotations` used to come from the motor's encoder, through the steer gears. Now the Talon FX reports the CANcoder's angle there. It still counts on past one full turn, and it now starts at the wheel's real angle. In Section 29.9, you used the difference between the two readings to check the steer gear ratio. That check has done its job. If you ever change a steer gear, go back to Chapter 29's code to run it again.

CTRE also has a setting called `FusedCANcoder`, which blends both encoders and is better. It needs a paid license (Phoenix Pro). `RemoteCANcoder` is free, and it is plenty here.

### The short way around, again

In Chapter 29, `enableContinuousInput` told your `PIDController` that half a turn left and half a turn right are the same place. The Talon FX has the same setting under another name: `ContinuousWrap`. If you forget it, a wheel at 179 degrees that is asked for -179 goes all the way around instead of moving 2 degrees.

### A kS for a motor that is trying to stand still

For the steering, kS has a puzzle in it. Friction pushes against the motion, so kS needs a direction. In a speed loop, that is easy: it is the direction you are asking for. But "point at 90 degrees" has no direction of motion in it.

The answer is to push **toward the target**. If the wheel is short of 90 degrees, kS pushes forward. If it is past, kS pushes back. Phoenix calls this `UseClosedLoopSign`.

It works well, with one danger. If kS is as big as the friction, then the tiniest error is enough to move the wheel. It slips past the target, kS flips, and it slips back. The wheel buzzes around its target forever. So for steering, we use about **half** of the kS that SysId measures. kP does the rest.

How close does the wheel get? It stops when the volts can no longer beat the friction. So, at worst, it stops short by this much:

```
(friction - kS) / kP
```

Try it with 0.1 volts of friction. Chapter 29's kP was 3.0 volts for each radian. One rotation is 2π radians, so that is 18.85 volts for each rotation:

| Gains | Worst error in rotations | In degrees |
|---|---|---|
| Chapter 29: kP 18.85, no kS | 0.1 / 18.85 = 0.0053 | 1.9 |
| kP 40, no kS | 0.1 / 40 = 0.0025 | 0.9 |
| kP 40, kS 0.05 | 0.05 / 40 = 0.00125 | 0.45 |

There is your wheel that "stops a few degrees short." On carpet, the friction is bigger than 0.1, and the error grows with it.

> **Why not make kP huge?**
>
> Then the worst error would be tiny. But a real module has mass, and its sensor's news arrives late over the CAN bus. Push too hard, and the wheel flies past its target before the loop knows. We tried this on CTRE's own simulated Talon FX, with a quarter turn. With a kP of 60, the wheel swung about 13 degrees past the target. With 40, it swung about 6 degrees past, and it was settled after about a tenth of a second.

> **Check yourself**
>
> After this chapter, the roboRIO's code crashes while the robot is driving. The Talon FX has its own loop, and it still knows its last request. Will the robot keep driving? (Answer below.)

> **Answer**
>
> No. A Talon FX only moves while the roboRIO keeps telling it that the robot is enabled (the heartbeat from Section 28.1). When the heartbeat stops, the motor stops. Moving the loop into the motor does not move the safety out of the roboRIO. But while the robot **is** enabled, a motor does keep following its last request until it hears a new one. "Somebody has to say stop" (Section 32.7) is just as true as before.

---
## 33.5 Build: Loops in the Motors, Tests on the D-pad

Start on a new branch:

```bash
git checkout main
git pull
git checkout -b sysid
```

Here is the plan:

| Step | File | What changes |
|---|---|---|
| 1 | `MotorGains`, `DriveConstants` | The new record, and two sets of gains |
| 2 | `ModuleIO` | Two new requests: a speed and an angle |
| 3 | `ModuleIOTalonFX` | The real motors run their own loops |
| 4 | `ModuleIOSim` | The pretend motors do too, and they get friction |
| 5 | `Module`, `Drive` | `runSetpoint` gets shorter, and SysId gets two ways in |
| 6 | `Characterization` | The eight tests |
| 7 | `RobotContainer` | The D-pad |

The project will not build again until Step 5 is done. Expect red lines until then.

### Step 1: The gains

Create `MotorGains.java` in `frc.robot.subsystems.drive`, with the code from the end of Section 33.3.

In `DriveConstants.java`, find the drive feedforward and the steering PID. Delete `DRIVE_KV_VOLT_SECONDS_PER_METER`, `STEER_KP`, and `STEER_KD` with their comments, and put this in their place:

```java
    // The drive motors' speed loop, per meter (Section 33.3). kS and kV are still the data sheet's guess.
    public static final double NOMINAL_VOLTS = 12.0;
    public static final MotorGains DRIVE_GAINS =
        new MotorGains(0.0, NOMINAL_VOLTS / FREE_SPEED_METERS_PER_SECOND, 2.0, 0.0);

    // The steer motors' angle loop, per rotation of the module (Section 33.3). No kV: it aims at a place, not a speed.
    public static final MotorGains STEER_GAINS = new MotorGains(0.0, 0.0, 40.0, 0.6);
    public static final double STEER_MAX_VOLTS = 6.0;
```

The drive's kS is 0, and its kV is the old 3.87, **on purpose**. You have not measured anything yet, so the code should not pretend that you have. You will replace these numbers in Section 33.6, when you have earned better ones.

The two kP values and the steering's kD are starting points. We picked them by trying them on CTRE's simulated Talon FX, not on a real robot. Section 33.8 tunes them on yours.

### Step 2: The IO interface

In `ModuleIO.java`, import `edu.wpi.first.math.geometry.Rotation2d`, and add two methods at the end:

```java
    /** Ask the drive motor to hold this wheel speed by itself, until it is asked for something else. */
    public default void setDriveVelocity(double metersPerSecond) {}

    /** Ask the steer motor to turn the wheel to this angle by itself, the short way around, and hold it there. */
    public default void setSteerAngle(Rotation2d angle) {}
```

The two methods that take volts stay. The motor check needs them, and so does SysId, because the whole point of a SysId test is to send volts and see what happens.

One comment changes too. Above `steerModuleRotations`:

```java
        // The steer motor, as it follows the CANcoder: the module's angle, counted on past one turn (Section 33.4).
```

### Step 3: The real module

Here is all of `ModuleIOTalonFX.java`. The new parts are the `Slot0` lines, the steer motor's feedback settings, two new requests, and the two new methods at the end.

```java
package frc.robot.subsystems.drive;

import com.ctre.phoenix6.BaseStatusSignal;
import com.ctre.phoenix6.StatusCode;
import com.ctre.phoenix6.StatusSignal;
import com.ctre.phoenix6.configs.CANcoderConfiguration;
import com.ctre.phoenix6.configs.TalonFXConfiguration;
import com.ctre.phoenix6.controls.PositionVoltage;
import com.ctre.phoenix6.controls.VelocityVoltage;
import com.ctre.phoenix6.controls.VoltageOut;
import com.ctre.phoenix6.hardware.CANcoder;
import com.ctre.phoenix6.hardware.TalonFX;
import com.ctre.phoenix6.signals.FeedbackSensorSourceValue;
import com.ctre.phoenix6.signals.InvertedValue;
import com.ctre.phoenix6.signals.NeutralModeValue;
import com.ctre.phoenix6.signals.SensorDirectionValue;
import com.ctre.phoenix6.signals.StaticFeedforwardSignValue;
import edu.wpi.first.math.filter.Debouncer;
import edu.wpi.first.math.filter.Debouncer.DebounceType;
import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.units.measure.Angle;
import edu.wpi.first.units.measure.AngularVelocity;
import edu.wpi.first.units.measure.Current;
import edu.wpi.first.units.measure.Temperature;
import edu.wpi.first.units.measure.Voltage;
import frc.robot.subsystems.drive.DriveConstants.ModuleConstants;

/** A real swerve module: two Krakens (each with a Talon FX inside) and a CANcoder, on the CAN bus (Chapters 28 to 33). */
public class ModuleIOTalonFX implements ModuleIO {
    private final TalonFX driveMotor;
    private final TalonFX steerMotor;
    private final CANcoder encoder;

    // The requests we send, made once and reused every loop (Section 28.7).
    private final VoltageOut driveRequest = new VoltageOut(0.0);
    private final VoltageOut steerRequest = new VoltageOut(0.0);
    private final VelocityVoltage driveSpeedRequest = new VelocityVoltage(0.0);
    private final PositionVoltage steerAngleRequest = new PositionVoltage(0.0);

    // The readings we want from each device. Each one is a signal that refreshes over CAN.
    private final StatusSignal<Angle> drivePosition;
    private final StatusSignal<AngularVelocity> driveVelocity;
    private final StatusSignal<Voltage> driveVolts;
    private final StatusSignal<Current> driveCurrent;
    private final StatusSignal<Temperature> driveTemperature;

    private final StatusSignal<Angle> steerPosition;
    private final StatusSignal<AngularVelocity> steerVelocity;
    private final StatusSignal<Voltage> steerVolts;
    private final StatusSignal<Current> steerCurrent;
    private final StatusSignal<Temperature> steerTemperature;

    private final StatusSignal<Angle> encoderPosition;

    // One late answer is not a lost device. Half a second of silence is (Chapter 21's debounce).
    private final Debouncer driveConnectedDebouncer = new Debouncer(0.5, DebounceType.kFalling);
    private final Debouncer steerConnectedDebouncer = new Debouncer(0.5, DebounceType.kFalling);
    private final Debouncer encoderConnectedDebouncer = new Debouncer(0.5, DebounceType.kFalling);

    public ModuleIOTalonFX(ModuleConstants module) {
        driveMotor = new TalonFX(module.driveCanId());
        steerMotor = new TalonFX(module.steerCanId());
        encoder = new CANcoder(module.encoderCanId());

        TalonFXConfiguration driveConfig = new TalonFXConfiguration();
        driveConfig.MotorOutput.Inverted = direction(module.driveInverted());
        driveConfig.MotorOutput.NeutralMode = NeutralModeValue.Brake;
        driveConfig.CurrentLimits.StatorCurrentLimit = DriveConstants.DRIVE_STATOR_LIMIT_AMPS;
        driveConfig.CurrentLimits.StatorCurrentLimitEnable = true;
        // Report wheel turns, not motor turns (Section 29.3).
        driveConfig.Feedback.SensorToMechanismRatio = DriveConstants.DRIVE_GEAR_RATIO;
        // The speed loop's gains. Ours are per meter, and a Talon FX counts wheel rotations (Section 33.3).
        MotorGains driveGains = DriveConstants.DRIVE_GAINS.perRotation(DriveConstants.WHEEL_CIRCUMFERENCE_METERS);
        driveConfig.Slot0.kS = driveGains.kS();
        driveConfig.Slot0.kV = driveGains.kV();
        driveConfig.Slot0.kP = driveGains.kP();
        driveConfig.Slot0.kD = driveGains.kD();
        PhoenixUtil.applyWithRetries(() -> driveMotor.getConfigurator().apply(driveConfig, DriveConstants.CONFIG_TIMEOUT_SECONDS),
            module.name() + " drive motor (CAN " + module.driveCanId() + ")");

        TalonFXConfiguration steerConfig = new TalonFXConfiguration();
        steerConfig.MotorOutput.Inverted = direction(module.steerInverted());
        steerConfig.MotorOutput.NeutralMode = NeutralModeValue.Brake;
        steerConfig.CurrentLimits.StatorCurrentLimit = DriveConstants.STEER_STATOR_LIMIT_AMPS;
        steerConfig.CurrentLimits.StatorCurrentLimitEnable = true;
        // Steer by the CANcoder, not by the motor's own encoder (Section 33.4).
        steerConfig.Feedback.FeedbackSensorSource = FeedbackSensorSourceValue.RemoteCANcoder;
        steerConfig.Feedback.FeedbackRemoteSensorID = module.encoderCanId();
        steerConfig.Feedback.RotorToSensorRatio = DriveConstants.STEER_GEAR_RATIO;
        steerConfig.Feedback.SensorToMechanismRatio = 1.0;
        // Angles wrap: take the short way around (Section 29.4).
        steerConfig.ClosedLoopGeneral.ContinuousWrap = true;
        // The angle loop's gains, already per rotation. kS pushes toward the target (Section 33.3).
        steerConfig.Slot0.kS = DriveConstants.STEER_GAINS.kS();
        steerConfig.Slot0.kP = DriveConstants.STEER_GAINS.kP();
        steerConfig.Slot0.kD = DriveConstants.STEER_GAINS.kD();
        steerConfig.Slot0.StaticFeedforwardSign = StaticFeedforwardSignValue.UseClosedLoopSign;
        steerConfig.Voltage.PeakForwardVoltage = DriveConstants.STEER_MAX_VOLTS;
        steerConfig.Voltage.PeakReverseVoltage = -DriveConstants.STEER_MAX_VOLTS;
        PhoenixUtil.applyWithRetries(() -> steerMotor.getConfigurator().apply(steerConfig, DriveConstants.CONFIG_TIMEOUT_SECONDS),
            module.name() + " steer motor (CAN " + module.steerCanId() + ")");

        // Counterclockwise is positive, and straight ahead reads 0 (Section 29.5).
        CANcoderConfiguration encoderConfig = new CANcoderConfiguration();
        encoderConfig.MagnetSensor.SensorDirection = module.encoderInverted()
            ? SensorDirectionValue.Clockwise_Positive
            : SensorDirectionValue.CounterClockwise_Positive;
        encoderConfig.MagnetSensor.MagnetOffset = module.encoderOffsetRotations();
        PhoenixUtil.applyWithRetries(() -> encoder.getConfigurator().apply(encoderConfig, DriveConstants.CONFIG_TIMEOUT_SECONDS),
            module.name() + " CANcoder (CAN " + module.encoderCanId() + ")");

        drivePosition = driveMotor.getPosition();
        driveVelocity = driveMotor.getVelocity();
        driveVolts = driveMotor.getMotorVoltage();
        driveCurrent = driveMotor.getStatorCurrent();
        driveTemperature = driveMotor.getDeviceTemp();

        steerPosition = steerMotor.getPosition();
        steerVelocity = steerMotor.getVelocity();
        steerVolts = steerMotor.getMotorVoltage();
        steerCurrent = steerMotor.getStatorCurrent();
        steerTemperature = steerMotor.getDeviceTemp();

        encoderPosition = encoder.getAbsolutePosition();
    }

    @Override
    public void updateInputs(ModuleIOInputs inputs) {
        // Ask for fresh values. If a device never answers, its status is not OK.
        StatusCode driveStatus = BaseStatusSignal.refreshAll(
            drivePosition, driveVelocity, driveVolts, driveCurrent, driveTemperature);
        StatusCode steerStatus = BaseStatusSignal.refreshAll(
            steerPosition, steerVelocity, steerVolts, steerCurrent, steerTemperature);
        StatusCode encoderStatus = BaseStatusSignal.refreshAll(encoderPosition);

        // The Talon FX already counts wheel turns; one wheel turn rolls one circumference.
        inputs.driveConnected = driveConnectedDebouncer.calculate(driveStatus.isOK());
        inputs.drivePositionMeters = drivePosition.getValueAsDouble() * DriveConstants.WHEEL_CIRCUMFERENCE_METERS;
        inputs.driveVelocityMetersPerSecond =
            driveVelocity.getValueAsDouble() * DriveConstants.WHEEL_CIRCUMFERENCE_METERS;
        inputs.driveAppliedVolts = driveVolts.getValueAsDouble();
        inputs.driveCurrentAmps = driveCurrent.getValueAsDouble();
        inputs.driveTemperatureCelsius = driveTemperature.getValueAsDouble();

        inputs.steerConnected = steerConnectedDebouncer.calculate(steerStatus.isOK());
        inputs.steerModuleRotations = steerPosition.getValueAsDouble();
        inputs.steerModuleRotationsPerSecond = steerVelocity.getValueAsDouble();
        inputs.steerAppliedVolts = steerVolts.getValueAsDouble();
        inputs.steerCurrentAmps = steerCurrent.getValueAsDouble();
        inputs.steerTemperatureCelsius = steerTemperature.getValueAsDouble();

        inputs.encoderConnected = encoderConnectedDebouncer.calculate(encoderStatus.isOK());
        inputs.encoderAbsoluteRotations = encoderPosition.getValueAsDouble();
    }

    @Override
    public void setDriveVolts(double volts) {
        driveMotor.setControl(driveRequest.withOutput(volts));
    }

    @Override
    public void setSteerVolts(double volts) {
        steerMotor.setControl(steerRequest.withOutput(volts));
    }

    @Override
    public void setDriveVelocity(double metersPerSecond) {
        double wheelRotationsPerSecond = metersPerSecond / DriveConstants.WHEEL_CIRCUMFERENCE_METERS;
        driveMotor.setControl(driveSpeedRequest.withVelocity(wheelRotationsPerSecond));
    }

    @Override
    public void setSteerAngle(Rotation2d angle) {
        steerMotor.setControl(steerAngleRequest.withPosition(angle.getRotations()));
    }

    /** Which way is positive? Counterclockwise unless the fact sheet says this motor is inverted. */
    private static InvertedValue direction(boolean inverted) {
        return inverted ? InvertedValue.Clockwise_Positive : InvertedValue.CounterClockwise_Positive;
    }
}
```

Take the new parts one at a time.

- **`driveGains`** is the converted record. The gains in `DriveConstants` stay in meters, where you can compare them with SysId and with other teams. The conversion happens in one place, on the way into the motor.
- **`FeedbackRemoteSensorID` and `FeedbackSensorSource`** tell the steer motor which CANcoder to listen to. A wrong ID here makes a module steer by **another module's** sensor, so it comes from the same record as the CANcoder object itself.
- **The two ratios** swapped jobs. `SensorToMechanismRatio` is now 1.0, because the CANcoder turns exactly once when the module does. `RotorToSensorRatio` is the steer gears, because the motor turns that many times for one turn of the sensor.
- **`PeakForwardVoltage` and `PeakReverseVoltage`** are the old `clamp` to 6 volts, done by the motor controller. They limit **everything** the steer motor does, including plain volts.
- **`setDriveVelocity`** divides by the circumference, because the request is in rotations per second.
- **There is no `if` that switches between volts and loops.** A Talon FX obeys the newest request, whatever kind it is.

> **Coming from Tuner X or AdvantageKit's template?**
>
> The numbers there look different because their gains are already per rotation. Multiply your drive gains by the wheel's circumference before you compare. AdvantageKit's template also offers `TorqueCurrentFOC` control, which needs Phoenix Pro.

### Step 4: The pretend module gets friction

Until now, the simulated wheels had no friction at all, and they needed exactly the data sheet's volts. A robot like that has nothing to teach SysId. This version has friction, and its motors run their own loops:

```java
package frc.robot.subsystems.drive;

import edu.wpi.first.math.MathUtil;
import edu.wpi.first.math.controller.PIDController;
import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.math.system.plant.LinearSystemId;
import edu.wpi.first.math.util.Units;
import edu.wpi.first.wpilibj.simulation.DCMotorSim;

/** A pretend swerve module: two simulated Krakens with friction, each running its own loop, and a pretend CANcoder. */
public class ModuleIOSim implements ModuleIO {
    // THE ANSWER KEY (Section 33.6): how the pretend wheel really behaves, per meter. SysId should find these.
    static final double ROLLING_KS_VOLTS = 0.2;
    static final double ROLLING_KV_VOLT_SECONDS_PER_METER = 3.85;
    static final double ROLLING_KA_VOLT_SECONDS_SQUARED_PER_METER = 0.32;

    // The pretend steering: how hard it is to spin up (AdvantageKit's template), and its friction.
    private static final double STEER_INERTIA_KG_METERS_SQUARED = 0.004;
    static final double STEERING_KS_VOLTS = 0.1;

    // A real Talon FX runs its loop 1000 times a second. The pretend one takes 20 small steps per robot loop.
    private static final int STEPS_PER_LOOP = 20;
    private static final double STEP_SECONDS = DriveConstants.LOOP_SECONDS / STEPS_PER_LOOP;
    // Slower than this counts as standing still, where friction can hold the wheel.
    private static final double STOPPED_RADIANS_PER_SECOND = 0.1;
    // Pretend motors never warm up.
    private static final double ROOM_TEMPERATURE_CELSIUS = 22.0;

    // The model wants volts per radian per second, so multiply by the meters in one radian: the wheel's radius.
    private final DCMotorSim driveSim = new DCMotorSim(
        LinearSystemId.createDCMotorSystem(
            ROLLING_KV_VOLT_SECONDS_PER_METER * DriveConstants.WHEEL_DIAMETER_METERS / 2.0,
            ROLLING_KA_VOLT_SECONDS_SQUARED_PER_METER * DriveConstants.WHEEL_DIAMETER_METERS / 2.0),
        DriveConstants.DRIVE_MOTOR);
    private final DCMotorSim steerSim = new DCMotorSim(
        LinearSystemId.createDCMotorSystem(
            DriveConstants.STEER_MOTOR, STEER_INERTIA_KG_METERS_SQUARED, DriveConstants.STEER_GEAR_RATIO),
        DriveConstants.STEER_MOTOR);

    // What a Talon FX keeps inside: its gains, what it was last asked for, and whether that was plain volts.
    private final PIDController driveLoop = new PIDController(
        DriveConstants.DRIVE_GAINS.kP(), 0.0, DriveConstants.DRIVE_GAINS.kD(), STEP_SECONDS);
    private final PIDController steerLoop = new PIDController(
        DriveConstants.STEER_GAINS.kP(), 0.0, DriveConstants.STEER_GAINS.kD(), STEP_SECONDS);
    private boolean driveHoldsSpeed = false;
    private boolean steerHoldsAngle = false;
    private double driveVolts = 0.0;
    private double steerVolts = 0.0;

    public ModuleIOSim() {
        steerLoop.enableContinuousInput(-0.5, 0.5);   // half a turn left is half a turn right (Section 29.4)
    }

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
            driveSim.setInputVoltage(
                afterFriction(driveVolts, driveSim.getAngularVelocityRadPerSec(), ROLLING_KS_VOLTS));
            steerSim.setInputVoltage(
                afterFriction(steerVolts, steerSim.getAngularVelocityRadPerSec(), STEERING_KS_VOLTS));
            driveSim.update(STEP_SECONDS);
            steerSim.update(STEP_SECONDS);
        }

        inputs.driveConnected = true;
        inputs.drivePositionMeters = driveSim.getAngularPositionRotations() * DriveConstants.WHEEL_CIRCUMFERENCE_METERS;
        inputs.driveVelocityMetersPerSecond = wheelMetersPerSecond();
        inputs.driveAppliedVolts = driveVolts;
        inputs.driveCurrentAmps = Math.abs(driveSim.getCurrentDrawAmps());
        inputs.driveTemperatureCelsius = ROOM_TEMPERATURE_CELSIUS;

        inputs.steerConnected = true;
        inputs.steerModuleRotations = steerSim.getAngularPositionRotations();
        inputs.steerModuleRotationsPerSecond = Units.radiansToRotations(steerSim.getAngularVelocityRadPerSec());
        inputs.steerAppliedVolts = steerVolts;
        inputs.steerCurrentAmps = Math.abs(steerSim.getCurrentDrawAmps());
        inputs.steerTemperatureCelsius = ROOM_TEMPERATURE_CELSIUS;

        // The pretend CANcoder: the module's total turning, wrapped into one turn like the real one (Section 29.4).
        // It is perfectly calibrated: straight ahead is exactly 0, with no offset to measure.
        inputs.encoderConnected = true;
        inputs.encoderAbsoluteRotations = MathUtil.inputModulus(steerSim.getAngularPositionRotations(), -0.5, 0.5);
    }

    @Override
    public void setDriveVolts(double volts) {
        driveHoldsSpeed = false;
        driveVolts = MathUtil.clamp(volts, -DriveConstants.NOMINAL_VOLTS, DriveConstants.NOMINAL_VOLTS);
    }

    @Override
    public void setSteerVolts(double volts) {
        steerHoldsAngle = false;
        steerVolts = MathUtil.clamp(volts, -DriveConstants.NOMINAL_VOLTS, DriveConstants.NOMINAL_VOLTS);
    }

    @Override
    public void setDriveVelocity(double metersPerSecond) {
        driveHoldsSpeed = true;
        driveLoop.setSetpoint(metersPerSecond);
    }

    @Override
    public void setSteerAngle(Rotation2d angle) {
        steerHoldsAngle = true;
        steerLoop.setSetpoint(angle.getRotations());
    }

    /** How fast the pretend wheel is rolling. */
    private double wheelMetersPerSecond() {
        return Units.radiansToRotations(driveSim.getAngularVelocityRadPerSec())
            * DriveConstants.WHEEL_CIRCUMFERENCE_METERS;
    }

    /**
     * The volts left over after friction takes its share. A moving wheel always loses kS, even while coasting.
     * A stopped wheel does not start until the volts beat kS.
     */
    private static double afterFriction(double volts, double radiansPerSecond, double ksVolts) {
        if (Math.abs(radiansPerSecond) < STOPPED_RADIANS_PER_SECOND) {
            return volts - MathUtil.clamp(volts, -ksVolts, ksVolts);
        }
        return volts - Math.copySign(ksVolts, radiansPerSecond);
    }
}
```

This is the biggest file of the chapter, but there are only three new ideas in it.

**The answer key.** The three `ROLLING_` constants at the top **are** the pretend robot. `createDCMotorSystem(kV, kA)` builds a motor model straight from a kV and a kA, instead of from a data sheet and a weight. So when you run SysId in the simulator, you know what the answer should be. That is the best way to learn a measuring tool: measure something whose size you already know.

We chose the kA of 0.32 so that the pretend wheel speeds up about as gently as it did in Chapter 29. That is several times lazier than a real Mini Swerve, and it makes the curve easy to see.

**Friction.** Look at `afterFriction`. If the wheel is moving, friction takes 0.2 volts, always against the motion. If the wheel is standing still, friction pushes back exactly as hard as you do, up to 0.2 volts. So 0.1 volts do nothing at all, and 0.5 volts start it moving.

**Twenty small steps.** The pretend Talon FX has to run its loop a thousand times a second, and your code runs fifty times. So each `updateInputs` takes twenty steps of one millisecond. Each step works out the volts, takes away the friction, and moves the motor a little.

One thing is easy to miss. The pretend motor uses the gains from `DriveConstants`, like the real one. The pretend **wheel** uses the answer key. The controller does not know the truth. It only knows what you measured. Keep those two apart in your head, because the real robot is the same: the carpet does not read your constants file.

### Step 5: `Module` and `Drive`

In `Module.java`, delete the `steerController` field, the `enableContinuousInput` line in the constructor with its comment, and the imports for `MathUtil` and `PIDController`. Then replace `runSetpoint`, and add one method below it:

```java
    /**
     * Point the wheel and roll it to match one module state from the kinematics (Section 29.6).
     * The motor controllers do the work: we only tell them the speed and the angle (Section 33.4).
     * Changes {@code state}: it is optimized and cosine-scaled in place, so the caller sees what was really asked.
     *
     * @param state the speed and angle this module should have
     */
    public void runSetpoint(SwerveModuleState state) {
        Rotation2d angle = getAngle();
        state.optimize(angle);       // never turn more than a quarter turn: roll backward instead
        state.cosineScale(angle);    // roll slowly until the wheel points the right way

        io.setDriveVelocity(state.speedMetersPerSecond);
        io.setSteerAngle(state.angle);
        Logger.recordOutput("Drive/" + name + "/RequestedMetersPerSecond", state.speedMetersPerSecond);
        Logger.recordOutput("Drive/" + name + "/RequestedRotations", state.angle.getRotations());
    }

    /** Hold the wheel straight ahead, and give the drive motor plain volts: SysId's rolling tests (Section 33.5). */
    public void rollStraight(double driveVolts) {
        io.setDriveVolts(driveVolts);
        io.setSteerAngle(Rotation2d.kZero);
    }
```

Compare it with Chapter 29's. The PID, the clamp, and the multiplication by kV are gone. What is left says what the module should **do**, and nothing about how.

The two `Requested` outputs matter for tuning. The log now has what you asked for next to what you got, in the same units: `RequestedMetersPerSecond` next to `DriveVelocityMetersPerSecond`, and `RequestedRotations` next to `EncoderAbsoluteRotations`.

`rollStraight` mixes the two worlds. It holds the wheel's angle with the loop, and it sends the drive motor plain volts. That is exactly what a rolling SysId test needs.

In `Drive.java`, add two methods that do the same thing to all four modules:

```java
    /** The same volts on all four drive motors, with every wheel held straight ahead: SysId's rolling tests (Section 33.5). */
    public void runDriveVolts(double volts) {
        for (Module module : modules) {
            module.rollStraight(volts);
        }
    }

    /** The same volts on all four steer motors, and none on the drive motors: SysId's steering tests (Section 33.5). */
    public void runSteerVolts(double volts) {
        for (Module module : modules) {
            module.setVolts(0.0, volts);
        }
    }
```

Build. The code compiles again, but several old tests are red. Some still look for volts, and `runSetpoint` does not send any. Others drive slowly, and the pretend wheels now have friction. Section 33.10 sorts them out after Step 7.

### Step 6: Eight tests in one class

You know the four tests from Section 16.3:

- **Quasistatic** (forward and reverse): the volts climb slowly, so acceleration is almost nothing. This shows kS and kV.
- **Dynamic** (forward and reverse): all the volts at once. This shows kA.

You also know `SysIdRoutine` from Chapter 20, and how to record its state through AdvantageKit from Section 25.5. Here you need two routines, one for rolling and one for steering.

First, though, decide how to **stop**. The Explorer had a fence made from its odometry. This robot is heavier and faster, so the fence should be something that cannot be wrong: **time**. Work it out by hand.

**The step.** It sends 4 volts for 1.5 seconds. At 4 volts, a wheel settles at about 0.99 meters per second (Section 33.2). Even if it reached that speed instantly, it could not go farther than 0.99 × 1.5 = **1.5 meters**.

**The ramp.** It climbs 1 volt per second for 4 seconds. The volts go evenly from 0 to 4, so the average is 2 volts, and 2 volts means about 0.47 meters per second. That gives 0.47 × 4 = **1.9 meters**.

So no rolling test can go two meters, whatever the odometry thinks. Friction and carpet only make it shorter. The robot does roll on for a few centimeters after the volts stop.

> **Why not longer tests?**
>
> More distance gives better numbers. CTRE recommends about 15 meters for a drive. If you have a gym, ask your mentor about a longer ramp. If you only have four meters, these tests are short but honest, and the simulator's answer key will show you how close they get.

Create `Characterization.java` in `frc.robot.commands`:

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

/** The eight SysId tests: four that roll the robot, and four that turn its modules (Chapter 33). */
public class Characterization {
    // Volts and time together are the fence: at 4 volts, no test can roll 2 meters (Section 33.5).
    private static final double ROLL_RAMP_VOLTS_PER_SECOND = 1.0;
    private static final double ROLL_STEP_VOLTS = 4.0;
    // The modules spin freely in the air, so half the volts are plenty.
    private static final double STEER_RAMP_VOLTS_PER_SECOND = 0.5;
    private static final double STEER_STEP_VOLTS = 2.0;

    private static final double RAMP_SECONDS = 4.0;
    private static final double STEP_SECONDS = 1.5;
    // Time for the wheels to turn straight ahead before a rolling test starts.
    private static final double STRAIGHTEN_SECONDS = 1.0;

    private final Drive drive;
    private final SysIdRoutine rolling;
    private final SysIdRoutine steering;

    public Characterization(Drive drive) {
        this.drive = drive;
        rolling = routine(
            "Rolling", ROLL_RAMP_VOLTS_PER_SECOND, ROLL_STEP_VOLTS, volts -> drive.runDriveVolts(volts.in(Volts)));
        steering = routine(
            "Steering", STEER_RAMP_VOLTS_PER_SECOND, STEER_STEP_VOLTS, volts -> drive.runSteerVolts(volts.in(Volts)));
    }

    /**
     * The slow ramp: the volts climb steadily from zero.
     *
     * @param direction forward or reverse
     * @param testSteering asked once, when the test starts: true to test the steering, false to roll the robot
     */
    public Command quasistatic(SysIdRoutine.Direction direction, BooleanSupplier testSteering) {
        return Commands.either(
                steering.quasistatic(direction),
                straighten().andThen(rolling.quasistatic(direction)),
                testSteering)
            .withName("SysId Quasistatic " + direction);
    }

    /**
     * The sudden step: all the volts at once.
     *
     * @param direction forward or reverse
     * @param testSteering asked once, when the test starts: true to test the steering, false to roll the robot
     */
    public Command dynamic(SysIdRoutine.Direction direction, BooleanSupplier testSteering) {
        return Commands.either(
                steering.dynamic(direction).withTimeout(STEP_SECONDS),
                straighten().andThen(rolling.dynamic(direction).withTimeout(STEP_SECONDS)),
                testSteering)
            .withName("SysId Dynamic " + direction);
    }

    /** Point every wheel straight ahead, and wait there for a moment. */
    private Command straighten() {
        return drive.run(() -> drive.runDriveVolts(0.0)).withTimeout(STRAIGHTEN_SECONDS);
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

- **It is not a command.** It is a class that **makes** commands, like the factory methods in Chapter 21. It has a constructor, because both routines need the drive.
- **`routine(...)`** is a `private` helper. The two routines differ in four things, and those four are its parameters. Everything they share is written once.
- **`straighten()`** gives the wheels a second to point straight ahead, at 0 volts of drive. Without it, the first moments of a test would show wheels that are still turning.
- **`Commands.either(a, b, condition)`** asks the condition **once**, when the command starts (Chapter 22). That is a safety decision. If your thumb slips off the bumper in the middle of a steering test, the robot must not start to roll.
- **The timeouts** are the fence. The ramp's is in the `Config`. The step needs a shorter one, so it gets its own `withTimeout`.
- **The state** is logged with `toString()`, because the SysId app wants `quasistatic-forward` and not `kQuasistaticForward` (Section 25.5).

### Step 7: The D-pad

In `RobotContainer.java`, import `frc.robot.commands.Characterization` and `edu.wpi.first.wpilibj2.command.sysid.SysIdRoutine`. In `configureBindings`, add this after the three kinematics checks:

```java
        // Test: hold the D-pad to run a SysId test. With the right bumper already down, it tests the steering (Section 33.5).
        Characterization characterization = new Characterization(drive);
        controller.povUp().and(RobotModeTriggers.test()).whileTrue(
            characterization.quasistatic(SysIdRoutine.Direction.kForward, controller.rightBumper()));
        controller.povDown().and(RobotModeTriggers.test()).whileTrue(
            characterization.quasistatic(SysIdRoutine.Direction.kReverse, controller.rightBumper()));
        controller.povRight().and(RobotModeTriggers.test()).whileTrue(
            characterization.dynamic(SysIdRoutine.Direction.kForward, controller.rightBumper()));
        controller.povLeft().and(RobotModeTriggers.test()).whileTrue(
            characterization.dynamic(SysIdRoutine.Direction.kReverse, controller.rightBumper()));
```

Add two rows to the controls table in the comment above the method:

```java
     * Test           D-pad          SysId, rolling: up/down slow ramp, right/left sudden step (hold)
     * Test           RB + D-pad     SysId, steering: the same four tests, WHEELS IN THE AIR (hold)
```

The D-pad does the same jobs as on the Explorer. The right bumper is only read at the moment you press the D-pad, so hold it **first**.

Now go to Section 33.10 and bring the tests up to date. When only three tests are red, commit:

```bash
git add .
git commit -m "Ch33: Speed and angle loops run in the motor controllers"
```

(Your teammates should not get a branch with red tests, so do not push yet.) Then come back. Those three red tests are waiting for you to measure something.

---

## 33.6 SysId in the Simulator, Where You Know the Answer

Start the simulator, and connect AdvantageScope. Pick **Teleoperated** and drive around for a minute. It should feel the same as before. The commands, the paths, and the pose did not change at all, because they only ever asked the drive for speeds.

### See the problem first

Pick **Test**, enable, and hold **X** (drive forward at 0.3 meters per second). Graph these two together:

- `RealOutputs` > `Drive` > `FrontLeft` > `RequestedMetersPerSecond`
- `Drive` > `FrontLeft` > `DriveVelocityMetersPerSecond`

You asked for 0.300, and you should see about **0.267**. The motor's own feedback is helping a little: without it, Section 33.1 says you would get 0.25. But it does not reach 0.3.

Why does P not close the gap? Because P needs an error to make any volts. If the error were zero, P would send nothing, and friction would slow the wheel down again. So it settles with an error that is just big enough. You could raise kP until nobody notices. Or you could tell the motor about the friction, and leave P with almost nothing to do.

### Run the eight tests

Stop the simulator and start it again, so that the tests get a log of their own. Then, in **Test** mode, enabled:

1. Hold D-pad **up** until the robot stops by itself. It waits a second, rolls for four, and stops. Let go.
2. Wait until it stands still. Hold **down** the same way.
3. Hold **right**, wait for it to stop, and let go.
4. Hold **left** the same way.
5. Now hold the **right bumper** and keep it down. Do the same four again: up, down, right, left. This time the wheels turn and turn, and the robot stays where it is.

Do each test **only once** in a log. If you make a mistake, stop the program, start it again, and do all eight again. SysId mixes up two tests with the same name.

> **No controller, or no D-pad?**
>
> In the Simulation GUI, a keyboard joystick has D-pad keys too (look at the settings of **Keyboard 0** in the **DS** menu, under POV). If that does not work on your computer, borrow a controller for this section.

Then disable, stop the program, and give the log to SysId, as in Section 25.5:

1. Open the newest `akit_` log in AdvantageScope.
2. Choose **File** > **Export Data...**, with the format **WPILOG** and the timestamps **AdvantageKit Cycles**. Save it on your Desktop.
3. Open SysId from VS Code: **WPILib: Start Tool** > **SysId**. Click **Open data log file...** and choose the exported file.

### Analyze the rolling

The Log Loader shows the log as a tree. Click the small triangles to open `RealOutputs` > `SysId` and `Drive` > `FrontLeft`. Then drag the entries into the **Data Selector**, starting with the Test State. The other slots appear after that:

| Slot or box | Rolling |
|---|---|
| Test State | `RealOutputs/SysId/RollingState` |
| Analysis Type | **Simple** (it starts on Elevator) |
| Velocity | `Drive/FrontLeft/DriveVelocityMetersPerSecond` |
| Position | `Drive/FrontLeft/DrivePositionMeters` |
| Voltage | `Drive/FrontLeft/DriveAppliedVolts` |
| Units | Meters |
| Velocity scaling, Position scaling | 1 and 1 |

Click **Load**, and read the gains in the Analyzer. It should look like this:

![The SysId app with the rolling tests of the front left module loaded. The Analyzer shows Ks 0.19, Kv 3.85, and Ka 0.32.](../images/ch33-sysid-rolling.png)

| | Answer key | What we got |
|---|---|---|
| Ks | 0.200 | 0.191 |
| Kv | 3.850 | 3.851 |
| Ka | 0.320 | 0.318 |

You measured a robot, and the measurement was right. Now you know that the tests are long enough, the entries are in the right slots, and the units are correct. When you do the same on the real robot, there is no answer key. But you will know that the **method** works.

Look at the **Diagnostic Plots** as well. In the top left one, the simulation lies right on top of the data. In the top right one, it follows the curve. The Sim velocity R² is 0.97. This is what a good fit looks like, and a real robot's plot will be rougher.

### Analyze the steering

The Data Selector is showing you a list of the tests it found. Click **Ok** to get the slots back. Drag in the steering's entries, and click **Load** again:

| Slot or box | Steering |
|---|---|
| Test State | `RealOutputs/SysId/SteeringState` |
| Analysis Type | Simple |
| Velocity | `Drive/FrontLeft/SteerModuleRotationsPerSecond` |
| Position | `Drive/FrontLeft/SteerModuleRotations` |
| Voltage | `Drive/FrontLeft/SteerAppliedVolts` |
| Units | **Rotations** |

> **Not `EncoderAbsoluteRotations`**
>
> It looks like the right one for Position. But it jumps from 0.5 to -0.5 on every turn (Section 29.4), and SysId would think that the wheel teleported. `SteerModuleRotations` keeps counting.

We got a Ks of about 0.097 (the answer key says 0.1) and a Kv of about 0.41 volts for each rotation per second. The steering's loop does not need the Kv. Its Ks is what you came for.

### What SysId says about kP

Below the gains is a section that you skipped in Chapter 16: **Feedback Analysis**. SysId can suggest a kP and a kD, because it now has a model of your motor. In Chapter 16, the units did not fit. Now they do: your loops turn an error into **volts**.

You still have the steering loaded, so start there:

1. Set **Gain Preset** to **CTRE Phoenix 6**, and **Loop Type** to **Position**.
2. Look at **Measurement Delay (ms)**, and type `1`. Do not skip this. (The reason is below.)
3. SysId asks how much error you can live with, and how many volts it may spend on it. The smaller the error, the bigger the kP. Leave **Max Position Error** at 0.1 rotations.
4. Read **Kp** and **Kd**.

SysId suggested a kP of about 60 and a kD of about 1.1. For the rolling, with **Loop Type** set to **Velocity**, it suggested a kP of about 5.8.

> **A number that should make you laugh**
>
> SysId tries to guess the measurement delay from your data. With ours, it guessed **minus 40 milliseconds**: a sensor that knows the future. With that in the box, it suggested a steering kP of **1569**. On a real module, that would shake the gears to pieces. The app did its math perfectly, on a number that made no sense. Your own common sense is part of every measurement. If an app tells you a kP that is thirty times bigger than everybody else's, do not type it in.

So is SysId right with 60, or are we with 40? Neither, for sure. SysId's number is perfect for a robot that behaves exactly like its model. Your robot also has loose gears, a frame that bends, and a sensor whose news comes late. So the book starts **lower** than SysId says, with 40 for the steering and 2.0 for the rolling. SysId tells you about how big kP should be, so you do not start at 0.4 or at 1569. The robot tells you the rest, in Section 33.8.

### Put the numbers in

In `DriveConstants`, use what you measured. With our numbers, rounded:

```java
    // The drive motors' speed loop, per meter (Section 33.3). kS and kV come from SysId (Sections 33.6 and 33.8).
    public static final double NOMINAL_VOLTS = 12.0;
    public static final MotorGains DRIVE_GAINS =
        new MotorGains(0.2, 3.85, 2.0, 0.0);

    // The steer motors' angle loop, per rotation of the module (Section 33.3). No kV: it aims at a place, not a speed.
    public static final MotorGains STEER_GAINS = new MotorGains(0.05, 0.0, 40.0, 0.6);
```

The steering's kS is half of the 0.1 that SysId found, for the reason in Section 33.4.

Run the tests. All three red ones turn green. Start the simulator, and hold **X** again: you ask for 0.300, and you get about **0.300**. The feedforward does nearly all of the work, and P cleans up.

Commit:

```bash
git add .
git commit -m "Ch33: Gains measured on the simulated robot"
```

> **Check yourself**
>
> In the simulator, change `ROLLING_KS_VOLTS` in the answer key from 0.2 to 0.4, and leave `DRIVE_GAINS` alone. You ask for 0.3 again. Is the wheel now too slow or too fast? Where on a real robot might this happen? (Answer below. Change it back afterward.)

> **Answer**
>
> Too slow. The wheel has more friction than the controller knows about, and P can only cover part of it. On a real robot, this happens when the carpet is different, the robot gets heavier, a bearing wears out, or somebody puts on new wheels. That is why teams measure again at the start of a season, and after big repairs.

---

## 33.7 On the Robot: Eight Real Tests

As we write this, nothing in this section has run on a real Mini Swerve. The code ran in the simulator, and the motor settings ran on CTRE's simulated Talon FX. So go slowly, keep a thumb near the space bar, and trust what you see over what the book says.

### Rules for a robot that does not look

A SysId test does not know about walls, people, or tape. On top of Chapter 30's driving rules:

1. **The steering tests are done on blocks. Always.** The wheels spin under the robot, and on the floor they would scrub and pull it around.
2. **The rolling tests need a lane**: at least 4 meters long and 2 meters wide, flat, and empty. The robot starts at one end, facing down the lane. Nobody stands in the lane or at its ends.
3. **Let go to stop.** The person who holds the D-pad watches the robot and not the screen. A second person has the space bar.
4. **Forward, then reverse.** Forward tests go down the lane, and reverse tests come back. If you do two forward tests in a row, you run out of lane.
5. **Say the test out loud** before you press: "Rolling, slow, forward. Enabling!"

### Step 1: Did the move into the motors work?

You changed who controls all eight motors. So before you measure anything, repeat the checks you already trust. Robot on blocks, deploy.

1. Look for alerts, and for Phoenix errors in the Driver Station. A setting that did not reach a motor shows up here.
2. While the robot is disabled, turn each wheel by hand. `SteerModuleRotations` and `EncoderAbsoluteRotations` must now move **together**, in the same direction. (The first keeps counting past half a turn.)
3. Run the motor check (**A**). It still uses plain volts.
4. Run the kinematics checks: **X**, **Y**, **B**. The wheels should turn quickly to their angles and stay there quietly.

If a module spins around and around, let go at once. Its motor and its CANcoder disagree about which way is positive (Section 29.9). If a module shakes or buzzes, let go, and lower `STEER_GAINS`: kP 20 and kS 0.

### Step 2: The steering, on blocks

Restart the robot code first, so that the tests get a fresh log. (In the Driver Station, use **Restart Robot Code** on the diagnostics tab.) Pick **Test**. With the right bumper held: up, down, right, left. Let the modules stop between tests. All four modules turn at the same time, so each test measures all four at once.

### Step 3: The rolling, on the floor

Put the robot at one end of the lane, facing down it. Restart the robot code, so the rolling tests get their own log. Without the bumper: up, down, right, left.

Watch how it rolls. It should go straight, and the wheels should not spin in place. If the wheels slip when a step starts, the numbers are not about your robot any more. They are about a slipping wheel. In that case, clean the wheels and the carpet, and lower `ROLL_STEP_VOLTS` to 3.

Measure with the robot the way it will really drive: battery in, bumpers on if it has them. Kraken motors and gears loosen up as they get warm, so drive around for a few minutes first.

### Step 4: Four modules, four answers

Download the logs, export them, and analyze them as in Section 33.6. But now do it for **each** module, and fill in this table on the fact sheet:

| Module | Rolling kS | Rolling kV | Rolling kA | R² | Steering kS |
|---|---|---|---|---|---|
| Front left | | | | | |
| Front right | | | | | |
| Back left | | | | | |
| Back right | | | | | |
| **Average** | | | | | |

The four rows will not agree perfectly, but they should be close. The table is also a health check for your robot, and it can find a problem that no eye can see:

| What you see | What it usually means |
|---|---|
| One module's kS is much bigger than the others | Something rubs in that module: a tight bearing, a bent axle, carpet fluff around the axle, or a dry gear |
| One module's kV is different by more than about 10 percent | A worn or different wheel, or the wrong gear in that module |
| kV is far from 3.87 on **all** modules | The gear ratio or the wheel diameter in `DriveConstants` is wrong, or SysId's Units box does not say Meters |
| Your kS is negative | Position and Velocity are in the wrong slots, or the robot was still moving when a test began |
| kA jumps around from test to test | Normal for a light robot. Do not use it |
| "No tests found" | The wrong entry is in Test State, or the log was exported without `RealOutputs` |

If one module is different, fix the **module** first, then measure again. Do not hide a broken bearing inside an average.

A kV close to 3.87 is a good sign. Gears do not change how many volts a speed takes, as long as the ratio in the code is right. It is kS that the data sheet could not know.

---

## 33.8 Your Numbers, and Tuning kP

### Step 1: Type them in

Put your averages into `DRIVE_GAINS`, and **half** of your average steering kS into `STEER_GAINS`. Two or three digits are enough, because your next measurement will not agree on the fourth.

Then make the simulator into **your** robot: copy your rolling kS and kV into the answer key at the top of `ModuleIOSim`, and your full steering kS into `STEERING_KS_VOLTS`. Leave the kA alone. From now on, a path that you try on the laptop meets the same friction as on your carpet.

Run all the tests. They use the constants, so they should stay green with your numbers. Commit, and say in the message where the numbers come from:

```bash
git add .
git commit -m "Ch33: Gains measured on our robot, shop carpet, average of four modules"
```

### Step 2: Tune the rolling

Deploy. Robot on the floor, with room in front of it. In Test mode, hold **X** (0.3 meters per second) for two seconds, and look at the requested and measured speed of each module.

| What the graph shows | What to do |
|---|---|
| Measured sits on requested, a little bumpy | Done. Stop here |
| Always a bit low, at every speed | kS is too small. Raise it by 0.02 |
| Fine when slow, but low when fast | kV is too small. Raise it by 1 or 2 percent |
| Slow to catch up after a change | Raise kP: 2.0, then 3.0 |
| The wheels growl, or the measured speed shakes | kP is too big. Cut it in half |

Notice the order. **Feedforward first, then kP.** If you raise kP to cover for a wrong kS, you get a drive that is loud, nervous, and still not right.

### Step 3: Tune the steering

Back on blocks. Hold **Y**, let go, hold **X**, let go. Each change is a quarter turn for every module. Graph `RequestedRotations` and `EncoderAbsoluteRotations`.

| What the graph shows | What to do |
|---|---|
| Arrives fast, stops within a degree (0.003 rotations), and is quiet | Done |
| Stops short, and always on the side it came from | Raise kP by 5, up to about 60 |
| Swings past the target and comes back | Lower kP by 5, or raise kD by 0.2 |
| Buzzes while standing still | Lower kS first, even to 0. If it still buzzes, lower kD |
| Swings back and forth, faster and faster | **Let go.** Cut kP in half |

Change one number at a time, and write down every try. "Tuned until it felt good" helps nobody next year.

> **kD is a brake, and a brake works all the time**
>
> kD calms a wheel that swings past its target. But look at what happens when you drive and spin together. The angles that you ask for never stop changing, so the wheels never arrive. They have to **chase**. While they chase, kD brakes them, and they trail behind the target by a few degrees. On CTRE's simulated Talon FX, doubling kD from 0.6 to 1.2 made the wheels trail about 50 percent more. So use as little kD as you need, and no more.

Then put the robot on the floor and check again. The carpet grips the wheels while they turn, so the steering needs more there than in the air. A module that stops a little short on carpet, but not on blocks, is normal. A bit more kP helps.

### Step 4: Look at the current

In Chapter 28, you gave the motors limits of 80 and 40 amps, and we promised to measure. Open a log from your rolling tests, and graph `DriveCurrentAmps` and `SteerCurrentAmps`. Look at the first moment of a sudden step, which is the hardest work the motors do in this chapter. Write the highest numbers on the fact sheet.

They are probably far below the limits. Here is why. A wheel can only push as hard as it grips. Take a robot of 15 kilograms, our example from Chapter 32. Each wheel carries a quarter of its weight, which is about 37 newtons. If the wheel grips with about its own load, it can push with 37 newtons, 0.0254 meters from its axle. That is 0.94 newton meters. Through the 5.14 gears, the motor has to make only 0.18 of those, and a Kraken makes about 0.019 for each amp. So the wheels start to slip at **about 9 or 10 amps**.

An 80 amp limit protects the wires and the battery. It does not keep a light robot from spinning its wheels. If your odometry suffers from slipping, a much lower limit on the drive motors can help. Talk to your mentor before you change it, and see the Explore section for how teams measure the real number.

---

## 33.9 Drive It Again

Now the part you kept Chapter 32's table for.

### The slow check

First, repeat Section 30.9's Step 7 on the same carpet: full stick forward for two seconds, and full spin for three. Write the new numbers next to the old ones:

| | Asked for | Chapter 30 | Now |
|---|---|---|---|
| Forward (m/s) | 1.0 | | |
| Spin (rad/s) | 3.14 | | |

### Out And Back, again

Same mark, same carpet, same path, and the same five runs, with all of Section 32.9's rules.

If you raised the path's speed in Section 32.9's Step 7, make sure that it is back at 1.0 and 1.0. If you change two things, you will not know which one helped. For the same reason, leave PathPlanner's gains alone. (If you had tuned them, use the same ones for both tables.)

| Run | Biggest `ErrorMeters`, Chapter 32 (cm) | Biggest `ErrorMeters`, now (cm) | Corner to L, Chapter 32 (cm) | Corner to L, now (cm) |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |
| 4 | | | | |
| 5 | | | | |

Before you run it, predict. Which column will change, and which will not?

In the simulator, you can do a fair comparison any time, because the wheels are always the same. We drove `Out And Back` with friction in the wheels, and changed only `DRIVE_GAINS`:

| `DRIVE_GAINS` | Biggest `ErrorMeters` (cm) |
|---|---|
| The data sheet's kV, no kS, no kP (what Chapter 32 had) | 3.1 |
| The data sheet's kV, no kS, kP 2.0 | 2.3 |
| Measured kS and kV, kP 2.0 | 1.8 |

On the floor, `ErrorMeters` should shrink too. The distance to the L may hardly change at all. You already know why, from Section 32.9: `ErrorMeters` is how well the robot follows its **own idea** of where it is. The tape measures whether that idea is **true**. Better motor control fixes the first. Wheel slip and a wheel diameter that is slightly off cause the second, and no gain in the world can fix that. The robot needs to look up and see where it is.

It gets eyes in Chapter 34.

### When something looks wrong

| What you see | What it usually means |
|---|---|
| Every module turns to a wrong angle and holds it firmly | The CANcoder offsets are missing or changed. Check them against the fact sheet |
| **One** module follows another module's angle | Its `FeedbackRemoteSensorID` is wrong, or two CANcoders have swapped IDs |
| A wheel sometimes takes the long way around | `ContinuousWrap` is missing |
| The drive runs about 6 times too weak or too strong | Per meter and per rotation got mixed up. Is `perRotation` used once, and only once? |
| The wheels creep or growl when the sticks are at zero | kP is too high, or something asks for a tiny speed all the time. Look at `RequestedMetersPerSecond` |
| It was good last week, and now it is slow | Low battery, a warmer or colder shop, or something rubs. Run SysId again and compare it with the fact sheet |
| The simulator is perfect, and the floor is not | That is what the floor is for. Trust the floor |

---
## 33.10 Tests: Nine More

Your 44 tests were written for a module that sends volts, in a world without friction. Six of them are red now. That is what tests are for. They noticed that something changed, and they make you say whether you meant it.

- **Three** still look for volts. You meant that change, so you will change the tests.
- **One** says that a robot that drives and spins no longer stays as close to its line. You will look at why.
- **Two** say that the robot is too slow (`spinningInPlaceMeasuresAsSpinningInPlace` and `facingLeftAnAwayRequestSlidesTheRobotToItsRight`). They are **right**. It is too slow, because the wheels have friction and the gains do not know it yet. Do not touch these two. Section 33.6 fixes the robot.

### A fake that remembers more

In `FakeModuleIO`, the old fields stay, and there are new ones for the two new requests. Here is the whole file:

```java
package frc.robot.subsystems.drive;

import edu.wpi.first.math.geometry.Rotation2d;

/** A pretend module for tests: it remembers the last thing it was asked for (Chapters 28 to 33). */
class FakeModuleIO implements ModuleIO {
    double driveVolts = 0.0;
    double steerVolts = 0.0;
    // The last speed and angle asked for, and whether that is still the newest request to each motor.
    double requestedMetersPerSecond = 0.0;
    Rotation2d requestedAngle = Rotation2d.kZero;
    boolean holdsSpeed = false;
    boolean holdsAngle = false;
    // Which way the pretend wheel points, in rotations, as the CANcoder would say.
    double encoderRotations = 0.0;
    // How far the pretend wheel has rolled, in meters. A test changes it to "drive" the robot.
    double driveMeters = 0.0;

    @Override
    public void updateInputs(ModuleIOInputs inputs) {
        inputs.driveConnected = true;
        inputs.steerConnected = true;
        inputs.encoderConnected = true;
        inputs.encoderAbsoluteRotations = encoderRotations;
        inputs.drivePositionMeters = driveMeters;
    }

    @Override
    public void setDriveVolts(double volts) {
        driveVolts = volts;
        holdsSpeed = false;
    }

    @Override
    public void setSteerVolts(double volts) {
        steerVolts = volts;
        holdsAngle = false;
    }

    @Override
    public void setDriveVelocity(double metersPerSecond) {
        requestedMetersPerSecond = metersPerSecond;
        holdsSpeed = true;
    }

    @Override
    public void setSteerAngle(Rotation2d angle) {
        requestedAngle = angle;
        holdsAngle = true;
    }
}
```

The two booleans copy how a real Talon FX behaves: the newest request wins. When somebody asks for volts, the loop is off.

### Bring the old tests up to date

In `ModuleTest`, replace the first test. The pretend wheel has friction now, so the answer comes from Section 33.2's equation, turned around:

```java
    @Test
    void sixVoltsRollsThePretendWheelAsFastAsItsAnswerKeySays() {
        Module module = new Module(new ModuleIOSim(), DriveConstants.FRONT_LEFT);

        module.setVolts(6.0, 0.0);
        for (int loop = 0; loop < 50; loop++) {   // one second of loops
            module.periodic();
        }

        // Friction takes kS, and kV turns the volts that are left into speed (Section 33.2).
        double expected =
            (6.0 - ModuleIOSim.ROLLING_KS_VOLTS) / ModuleIOSim.ROLLING_KV_VOLT_SECONDS_PER_METER;
        assertEquals(expected, module.getVelocityMetersPerSecond(), expected * 0.05);
        assertEquals(0.0, module.getAngle().getRotations(), 1e-9);
    }
```

You can delete its import of `Units`. Then replace the two tests from Chapter 29 that looked at volts:

```java
    @Test
    void aWheelNeverTurnsMoreThanAQuarterTurn() {
        FakeModuleIO io = new FakeModuleIO();   // points straight ahead
        Module module = new Module(io, DriveConstants.FRONT_LEFT);
        module.periodic();

        // "Point straight back and roll at 1 m/s": the same as "stay put and roll backward."
        module.runSetpoint(new SwerveModuleState(1.0, Rotation2d.k180deg));

        assertEquals(-1.0, io.requestedMetersPerSecond, 1e-9);   // rolls backward instead of turning around
        assertEquals(0.0, io.requestedAngle.getDegrees(), 1e-6);
    }

    @Test
    void aWheelPointingTheWrongWayDoesNotRollYet() {
        FakeModuleIO io = new FakeModuleIO();   // points straight ahead
        Module module = new Module(io, DriveConstants.FRONT_LEFT);
        module.periodic();

        // "Point left and roll": the wheel is a quarter turn away, so cosine scaling holds the speed at 0.
        module.runSetpoint(new SwerveModuleState(1.0, Rotation2d.kCCW_90deg));

        assertEquals(0.0, io.requestedMetersPerSecond, 1e-6);
        assertEquals(90.0, io.requestedAngle.getDegrees(), 1e-6);
    }
```

These are better tests than before. They used to ask "are the volts positive?", which was only a hint of the answer. Now they can check the exact speed and the exact angle.

In `DriveTest`, change the test about the end of a path, and import `assertFalse`:

```java
    @Test
    void theEndOfAPathTurnsEveryMotorOff() {
        FakeModuleIO[] ios = {new FakeModuleIO(), new FakeModuleIO(), new FakeModuleIO(), new FakeModuleIO()};
        Drive drive = new Drive(new FakeGyroIO(), ios[0], ios[1], ios[2], ios[3]);
        drive.periodic();

        drive.runPathVelocity(new ChassisSpeeds(0.0, 0.5, 0.0));   // slide left: every wheel has to turn
        assertTrue(ios[0].holdsAngle, "the front left wheel should be steering");

        drive.runPathVelocity(new ChassisSpeeds());   // what PathPlanner sends, once, when a path is over
        for (FakeModuleIO io : ios) {
            assertFalse(io.holdsSpeed || io.holdsAngle, "both loops should be off");
            assertEquals(0.0, io.driveVolts, 1e-9);
            assertEquals(0.0, io.steerVolts, 1e-9);
        }
    }
```

This one is about safety. When a path is over, it is not enough that the volts are zero. Both **loops** have to be off. A motor that is still holding a speed would send its own volts a millisecond later.

The last one is `drivingWhileSpinningStaysNearTheLine`. Change its last two lines:

```java
        // The wheels chase angles that never stop turning, and trail them a little (Section 33.8).
        assertEquals(0.0, pose.getY(), 0.12);   // without discretize, it misses by about 0.14
```

Be honest with yourself about a change like this. We made a test **easier**, and that is often a bad sign. Here is our reason. The simulated robot now drifts about 10 centimeters sideways in three meters, and it used to be about 5. The new loops have friction to fight, and a kD that brakes a wheel while it chases its target. In return, the wheels stop without swinging. The test still does its real job, because without `discretize` it fails. If you cannot give a reason like that, do not touch the number.

### Two for the pretend module

Add these at the end of `ModuleTest`:

```java
    @Test
    void aSlowWheelReallyRollsAtTheSpeedItWasAskedFor() {
        Module module = new Module(new ModuleIOSim(), DriveConstants.FRONT_LEFT);
        module.periodic();

        for (int loop = 0; loop < 50; loop++) {   // one second
            module.runSetpoint(new SwerveModuleState(0.3, Rotation2d.kZero));
            module.periodic();
        }

        // Before this chapter, friction ate the difference and this wheel rolled at about 0.25.
        assertEquals(0.3, module.getVelocityMetersPerSecond(), 0.01);
    }

    @Test
    void aWheelTurnsAQuarterTurnAndStopsWithinADegree() {
        Module module = new Module(new ModuleIOSim(), DriveConstants.FRONT_LEFT);
        module.periodic();

        for (int loop = 0; loop < 25; loop++) {   // half a second
            module.runSetpoint(new SwerveModuleState(0.0, Rotation2d.kCCW_90deg));
            module.periodic();
        }

        // Both a quarter turn left and a quarter turn right line the wheel up (Section 29.4), so ignore the sign.
        assertEquals(90.0, Math.abs(module.getAngle().getDegrees()), 1.0);
    }
```

The first one is this chapter in one test. It asks for a slow roll and checks the real speed. With the data sheet's numbers, it is **red**, like the two old ones. They turn green together in Section 33.6, when you put in what you measured. Writing a test that fails first, and then making it pass, is something many programmers do on purpose. They call it **test-driven development**.

### Three for the record

Create `MotorGainsTest.java` in `src/test/java/frc/robot/subsystems/drive`:

```java
package frc.robot.subsystems.drive;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

/** The hand math from Sections 33.2 and 33.3. No robot, no HAL. */
class MotorGainsTest {
    private static final MotorGains EXAMPLE = new MotorGains(0.2, 3.85, 2.0, 0.0);

    @Test
    void perRotationConvertsEverythingExceptKs() {
        MotorGains converted = EXAMPLE.perRotation(0.16);   // a wheel that rolls 0.16 m per rotation

        assertEquals(0.2, converted.kS(), 1e-9);     // plain volts: nothing to convert
        assertEquals(0.616, converted.kV(), 1e-9);
        assertEquals(0.32, converted.kP(), 1e-9);
    }

    @Test
    void feedforwardPushesAgainstFrictionInBothDirections() {
        assertEquals(1.355, EXAMPLE.feedforwardVolts(0.3), 1e-9);
        assertEquals(-1.355, EXAMPLE.feedforwardVolts(-0.3), 1e-9);
        assertEquals(0.0, EXAMPLE.feedforwardVolts(0.0), 1e-9);
    }

    @Test
    void aNegativeGainIsRefused() {
        assertThrows(IllegalArgumentException.class, () -> new MotorGains(0.2, 3.85, -2.0, 0.0));
    }
}
```

The first test checks that kS does **not** change. A test for something that must not happen is as useful as the other kind.

### Four for the SysId tests

Section 33.5 promised that no rolling test goes two meters. A promise like that belongs in a test. Create `CharacterizationTest.java` in `src/test/java/frc/robot/commands`:

```java
package frc.robot.commands;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.first.hal.HAL;
import edu.wpi.first.math.geometry.Pose2d;
import edu.wpi.first.wpilibj.simulation.DriverStationSim;
import edu.wpi.first.wpilibj.simulation.SimHooks;
import edu.wpi.first.wpilibj2.command.Command;
import edu.wpi.first.wpilibj2.command.CommandScheduler;
import edu.wpi.first.wpilibj2.command.sysid.SysIdRoutine.Direction;
import frc.robot.subsystems.drive.Drive;
import frc.robot.subsystems.drive.GyroIO;
import frc.robot.subsystems.drive.ModuleIOSim;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The SysId tests, driven by the simulated robot: how far they roll, and what really stops them (Chapter 33). */
class CharacterizationTest {
    private Drive drive;
    private Characterization characterization;

    @BeforeEach
    void setUp() {
        HAL.initialize(500, 0);
        SimHooks.pauseTiming();
        DriverStationSim.setTest(true);
        DriverStationSim.setEnabled(true);
        DriverStationSim.notifyNewData();

        drive = new Drive(
            new GyroIO() {}, new ModuleIOSim(), new ModuleIOSim(), new ModuleIOSim(), new ModuleIOSim());
        characterization = new Characterization(drive);
    }

    @AfterEach
    void tearDown() {
        CommandScheduler.getInstance().cancelAll();
        CommandScheduler.getInstance().unregisterAllSubsystems();
        DriverStationSim.resetData();
        DriverStationSim.notifyNewData();
        SimHooks.resumeTiming();
    }

    /** Let {@code seconds} of robot time go by, one 20 ms loop at a time. */
    private void runFor(double seconds) {
        int loops = (int) Math.round(seconds / 0.02);
        for (int loop = 0; loop < loops; loop++) {
            CommandScheduler.getInstance().run();
            SimHooks.stepTiming(0.02);
        }
    }

    @Test
    void theRampEndsByItselfInsideTwoMeters() {
        Command test = characterization.quasistatic(Direction.kForward, () -> false);
        CommandScheduler.getInstance().schedule(test);
        runFor(6.0);

        assertFalse(test.isScheduled(), "the ramp should time out by itself");
        double meters = drive.getPose().getX();
        assertTrue(meters > 1.5 && meters < 2.0, "rolled " + meters + " m");
    }

    @Test
    void theStepEndsByItselfInsideTwoMeters() {
        Command test = characterization.dynamic(Direction.kReverse, () -> false);
        CommandScheduler.getInstance().schedule(test);
        runFor(3.5);

        assertFalse(test.isScheduled(), "the step should time out by itself");
        double meters = drive.getPose().getX();
        assertTrue(meters < -1.1 && meters > -2.0, "rolled " + meters + " m");
    }

    @Test
    void theSteeringTestStaysASteeringTestAndDoesNotRoll() {
        boolean[] bumper = {true};
        Command test = characterization.quasistatic(Direction.kForward, () -> bumper[0]);
        CommandScheduler.getInstance().schedule(test);
        runFor(1.0);
        bumper[0] = false;   // a thumb slips off the bumper in the middle of the test
        runFor(2.0);

        assertTrue(test.isScheduled());
        Pose2d pose = drive.getPose();
        assertEquals(0.0, pose.getTranslation().getNorm(), 0.02);
    }

    @Test
    void lettingGoStopsTheRobot() {
        Command test = characterization.dynamic(Direction.kForward, () -> false);
        CommandScheduler.getInstance().schedule(test);
        runFor(1.5);
        assertTrue(drive.getChassisSpeeds().vxMetersPerSecond > 0.5, "should be rolling");

        test.cancel();   // what letting go of the D-pad does
        runFor(1.0);
        assertEquals(0.0, drive.getChassisSpeeds().vxMetersPerSecond, 0.02);
    }
}
```

- **The first two** drive a whole SysId test with nobody letting go. The robot has to stop by itself, inside two meters. If a teammate changes a ramp or a voltage one day, these tests do the math from Step 6 again.
- **The third** uses a `boolean[]` with one box as a pretend bumper. (A lambda cannot use a local variable that changes, but it can look inside an array that does.) The thumb slips off after a second, and the robot must stay where it is.
- **The fourth** lets go in the middle of the hardest test.

Run everything. You should have **53 tests**: 44 old ones, two more in `ModuleTest`, three in `MotorGainsTest`, and four in `CharacterizationTest`. Until Section 33.6, three of them are red. After it, all 53 are green.

### Make them fail

Break each of these, see which test notices, and put it back:

1. In `MotorGains.perRotation`, convert kS as well.
2. In `Module.runSetpoint`, delete the `optimize` line.
3. In `Characterization`, change `RAMP_SECONDS` to 6.0. How far does the robot go now?
4. In `Characterization`, replace `Commands.either(...)` in `quasistatic` with `Commands.either(...)` that has its first two arguments swapped. Which test saves you from rolling a robot that should be on blocks?
5. In `DRIVE_GAINS`, type a minus sign in front of the kP. How many tests fail, and what do they say?

The last one is worth a look. In our project, 33 tests failed at once, because the constants themselves refuse to load. Of those, 32 say only `NoClassDefFoundError: Could not initialize class`, which sounds like something is missing. Exactly **one** says `ExceptionInInitializerError`, and under it, after `Caused by:`, is your own message with the negative kP. When a whole wall of tests goes red at once, look for the one that is different.

Push, and open a pull request into `main`:

```bash
git push -u origin sysid
```

The reviewer checks: the gains in `DriveConstants` match the fact sheet; `perRotation` is used for the drive gains and not for the steering's; `STEER_GAINS` has half of the measured kS; `ContinuousWrap` is on; the rolling tests still end inside two meters; and GitHub is green.

---

## 33.11 What You Built

- **Two equations' worth of truth about your robot**: kS and kV for rolling, and kS for steering, measured on your floor.
- **Eight loops in eight motor controllers**, a thousand times a second, and a roboRIO that only says what it wants.
- **`MotorGains`**: a record that refuses nonsense and converts its own units.
- **A simulator with friction** that you can turn into your own robot.
- **`Characterization`**: eight tests on a D-pad, with a fence made of time.
- **A before and after table**, which is how an engineer says "it got better."
- **Fifty-three tests.**

> **What comes next**
>
> Your robot now does what it is told, closely. But it still believes whatever you tell it about where it starts, and every slip of a wheel makes it a little more wrong. In Chapter 34, you will bolt on a camera, and the robot will find **AprilTags** on the walls and correct its own pose. That is the last piece of the Mini Swerve.

---

## Chapter Summary

> **What you learned in Chapter 33**
>
> * A data sheet describes a motor alone. **kS** is the friction that it cannot know, and it hurts the most at low speed.
> * At a steady speed, volts = kS + kV × speed. **Two speeds give both numbers**: subtract, and the friction cancels.
> * On a light robot, SysId's **kA** is shaky. Write it down, and leave it out.
> * A **Talon FX runs its own loop** 1000 times a second. The roboRIO sends a speed (`VelocityVoltage`) or an angle (`PositionVoltage`), and the gains live in `Slot0`.
> * Steer by the CANcoder (`RemoteCANcoder`), and wrap the angle (`ContinuousWrap`).
> * For holding a position, kS pushes toward the target. Use **about half** of the measured value, or the wheel buzzes.
> * Gains are "volts for each something." When the something changes from meters to rotations, kV, kP, and kD convert. **kS does not.**
> * Try a measuring tool on something you already know. The simulator has an **answer key**.
> * Feedforward first, then kP. Change one thing at a time, and write it down.
> * New Java: a record's **compact constructor** checks its values, and a record's methods return a **new** record.

---

## Exercises

### Practice

**1. Two speeds.** Find kS and kV for each robot. Then predict the volts for the last column.

| Robot | Speed at 2 V | Speed at 4 V | kS | kV | Volts for 0.5 m/s |
|---|---|---|---|---|---|
| Example | 0.468 | 0.987 | 0.20 | 3.85 | 2.12 |
| A | 0.45 | 0.95 | | | |
| B | 0.30 | 0.80 | | | |
| C | 0.72 | 1.52 | | | |

One of these robots needs its bearings looked at. Which one, and how can you tell? And one of them has different gears from the others. Which one?

**2. Convert.** Your wheel's circumference is 0.16 meters. Fill in the table by hand. Then turn one row into a test.

| Gain | Per meter | Per rotation |
|---|---|---|
| kS | 0.25 | |
| kV | 4.00 | |
| kP | | 0.48 |

**3. How short does it stop?** Use (friction - kS) / kP, and turn the answers into degrees.

| Friction (V) | kS (V) | kP (V per rotation) | Worst error (rotations) | Degrees |
|---|---|---|---|---|
| 0.1 | 0 | 18.85 | 0.0053 | 1.9 |
| 0.3 | 0 | 18.85 | | |
| 0.3 | 0 | 40 | | |
| 0.3 | 0.15 | 40 | | |

What happens if kS is 0.35 in the last row?

**4. A record with rules.** Write a record `CurrentLimits(double driveAmps, double steerAmps)` with a compact constructor that refuses anything that is not above zero, and anything above 120. Give it a method `scaledBy(double factor)` that returns a new one. Write two tests: one for the refusal, and one that shows that `scaledBy` leaves the original alone.

**5. Turn P off.** In the simulator, set the kP in `DRIVE_GAINS` to 0 and leave kS and kV as you measured them. Hold X, then drive around. What still works, and what is worse? Then do the opposite: kS and kV at 0, and kP at 2.0. How fast does the wheel really go when you ask for 0.3? Why? Put the gains back.

**6. A bigger mystery robot.** Ask a teammate to change the three `ROLLING_` constants in `ModuleIOSim` without telling you, and to keep kV between 2 and 6. Run the four rolling tests, and find all three numbers with SysId. Then look at the answers. Which of the three was the farthest off?

### Build (Mini Swerve)

Measure the Mini Swerve, and give its motors their own loops.

1. On branch `sysid`, add `MotorGains`, the two sets of gains, and the two new requests in `ModuleIO` (Section 33.5, Steps 1 and 2).
2. Write the new `ModuleIOTalonFX` and `ModuleIOSim`, and shorten `Module.runSetpoint` (Steps 3 to 5).
3. Write `Characterization`, and put it on the D-pad (Steps 6 and 7).
4. Fix the old tests and write the nine new ones: 53 tests, with three red (Section 33.10).
5. Run the eight tests in the simulator, analyze them in SysId, and compare them with the answer key. Put the numbers in: **53 tests, all green** (Section 33.6).
6. On blocks: repeat the motor check and the kinematics checks, then the four steering tests (Section 33.7, Steps 1 and 2).
7. On the floor: the four rolling tests, and the table with four modules on the fact sheet (Steps 3 and 4).
8. Type in your numbers, make the simulator into your robot, and tune (Section 33.8).
9. Drive `Out And Back` five times, and fill in the before and after table (Section 33.9).
10. Push, open the pull request, have a teammate review it against Section 33.10's checklist, wait for green, and merge.

When the measured speed sits on the requested speed at 0.3 meters per second, the new table is better than the old one, and GitHub shows 53 green tests, the Mini Swerve is ready for its camera in Chapter 34.

> **Checkpoint**
>
> Stuck, or did the build stop working and you cannot find why? Ask your mentor for the **Chapter 33 checkpoint**: a known-good copy of the project at the end of this chapter. Do not copy it over your work. Compare it with yours, file by file (in VS Code, right-click a file and choose **Select for Compare**, then right-click yours and choose **Compare with Selected**), find the difference, and fix your own code. Then commit as usual. The gains in the checkpoint are the simulator's. **Yours belong to your robot**, so do not "fix" those.

### Reflect

Answer in 2 to 3 sentences each, and add your answers to `reflections.md`:

1. Why does friction matter more at 0.3 meters per second than at 3? Use numbers.
2. The roboRIO used to work out the volts, and now the motor controller does. Name one thing that got better, and one thing that the roboRIO still has to do itself. Why can the motor not do it?
3. Why did we run SysId on a simulated robot first, when we typed its numbers in ourselves?
4. `ErrorMeters` got smaller, but the robot misses the L by the same amount. Is that a failure? What is left to fix?
5. A teammate finds kS = 0.6 on one module and 0.2 on the other three, and wants to use the average, 0.3. What do you say?
6. The compact constructor throws an exception, and the robot program will not start. Why is that better than printing a warning?

If any answer feels shaky, re-read Sections 33.2, 33.4, and 33.7.

### Git

On the `sysid` branch, one commit per idea:

```bash
git add .
git commit -m "Ch33: Speed and angle loops run in the motor controllers"
git add .
git commit -m "Ch33: Gains measured on the simulated robot"
git add .
git commit -m "Ch33: Gains measured on our robot, shop carpet, average of four modules"
git push -u origin sysid
```

Then try to answer this with Git alone: when did the drive's kV change, who changed it, and why? This command shows the history of just those lines:

```bash
git log -L "/DRIVE_GAINS =/,+1:src/main/java/frc/robot/subsystems/drive/DriveConstants.java"
```

A gain without a story is a mystery number. In March, somebody will ask where 3.85 came from. A good commit message answers them, even if you are not in the room.

### Collab: The Blind Measurement

Work in two pairs, with the robot and one fact sheet.

1. **Pair A** runs the four rolling tests and analyzes the front left module. **Pair B** does the same, from the start, with a new log. Neither pair tells the other its numbers.
2. Write both sets on the board at the same time.
3. How far apart are they, in percent, for kS, kV, and kA? Which number can you trust? How many digits of it deserve to be in the code?
4. Agree on the numbers for the team. Then write three sentences for next year's team on the fact sheet: how to run the tests, on which floor, and with which battery.

If the two pairs disagree by more than 10 percent on kV, do not average. Find out why.

### Explore

- **Slip current.** AdvantageKit's TalonFX swerve template describes how teams measure the current at which the wheels start to slip: the robot stands against a solid wall, and the volts climb slowly until the wheels break loose. Read it. Then, only with your mentor, decide whether your team wants to do it.
- **Turn it on its head.** `SwerveDriveKinematics` can point all four wheels so that the robot spins instead of rolls. Teams use that to measure how hard the robot is to turn (its moment of inertia, which you guessed in Chapter 32). Read about MOI in PathPlanner's robot config guide. What would you have to change in `Characterization`?
- **CTRE's own way.** Phoenix 6 comes with a swerve library that has SysId routines built in. Find `SysIdSwerveTranslation` in CTRE's documentation. Which volts do they use for the step, and why can they be higher than ours?
- **FusedCANcoder.** Read about it in CTRE's documentation of remote sensors. What does it do that `RemoteCANcoder` cannot? When would it be worth paying for?
- **The Explorer again.** Get your XRP out, and find its kS and kV by hand with two speeds. Do they agree with what SysId told you in Chapter 16?

---

> **Additional Resources**
>
> * **WPILib System Identification**: [docs.wpilib.org](https://docs.wpilib.org/en/stable/docs/software/advanced-controls/system-identification/index.html) the app, step by step, with pictures of good and bad data
> * **AdvantageKit SysId Compatibility**: [docs.advantagekit.org](https://docs.advantagekit.org/features/sysid-compatibility) recording the test state, and exporting a log that SysId can read
> * **AdvantageKit TalonFX Swerve Template**: [docs.advantagekit.org](https://docs.advantagekit.org/getting-started/template-projects/talonfx-swerve-template) a full swerve program with its own feedforward, wheel radius, and slip current procedures
> * **Phoenix 6 Closed-Loop Overview**: [v6.docs.ctr-electronics.com](https://v6.docs.ctr-electronics.com/en/stable/docs/api-reference/device-specific/talonfx/closed-loop-requests.html) every loop that a Talon FX can run, and what each gain means
> * **Phoenix 6 Remote Sensors**: [v6.docs.ctr-electronics.com](https://v6.docs.ctr-electronics.com/en/stable/docs/api-reference/device-specific/talonfx/remote-sensors.html) `RemoteCANcoder`, `FusedCANcoder`, and which ones need a license
> * **Controls Engineering in FRC**: [file.tavsys.net](https://file.tavsys.net/control/controls-engineering-in-frc.pdf) a free book, for the day you want to know why all of this works

---

*Next up, Chapter 34: Vision. The robot does exactly what it is told, and believes everything you say about where it is. Next, you give it eyes.*

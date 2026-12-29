# Chapter 37: Pneumatics and Solenoids

In Chapter 35, you built an elevator, an arm, and an intake. In Chapter 36, they scored two pieces with nobody at the sticks. Every one of them has a motor, a sensor that measures where it is, and a loop that keeps correcting it.

This chapter's mechanism has none of that. It has two places to be, and nothing in between. No sensor tells you where it is. No loop holds it. It moves in a blink, it pushes with the weight of a small child, and it runs on squeezed air.

That sounds like less work, and for the code, it is. The whole command to a cylinder is one `boolean`. The hard questions are different ones: **What does it do when the power goes away? What does it do when the air runs out? And who is standing next to it?** You will answer them before you write a line of code.

By the end of this chapter, your team will have:

- a drawing of the way air takes through the robot, with every safety part on it,
- the size of a cylinder, its force, and its appetite for air, worked out by hand,
- a jaw around the rollers that is opened by air and closed by a spring,
- a subsystem that watches the tank, and says so when the tank is low or the sensor is unplugged,
- pretend air in the simulator, which can run out,
- Chapter 36's routines, still scoring two, with the new jaw and not one changed line in `AutoRoutines`,
- and 111 green tests.

On the Java side, you will meet a number that is **not a number**, and you will learn to give things back when you are done with them.

> **This is still the example robot**
>
> The jaw, its cylinder, and its tank are made up, like the rest of the Competition Bot. We chose a jaw because it needs so little hardware: one valve and one cylinder. Your robot may use air for something else, or not at all. Read the chapter anyway, up to Section 37.4. You will share a pit with teams whose robots are full of it.

> **Compressed air stores energy**
>
> When you switch a robot off, its motors are done. Its air is not. A full tank stays full for hours, and it can move a cylinder when nobody has touched a computer. So this chapter adds one rule to all the others, and it is the most important sentence in it: **before you put your hands into a robot with air, open the vent, and look at the gauges until they read zero.** Stay in the simulator until your team has read Section 37.10.

> **How to split this chapter**
>
> Four meetings.
>
> | Meeting | Sections | Where | Ends with |
> |---|---|---|---|
> | 1 | 37.1 to 37.4 | Anywhere, with paper, and if possible next to a robot with air | A drawing, a force, and a failure table |
> | 2 | 37.5 to 37.7 | A laptop | The jaw in the program, and 100 green tests |
> | 3 | 37.8 and 37.9 | A laptop | 111 green tests, and a pull request |
> | 4 | 37.10 | The robot | A jaw that opens, closes, and holds its pressure |

---

## 37.1 Two Places to Be

Watch your intake from Chapter 35 hold a game piece. The rollers pull with half a volt, all the time, so that the piece does not work itself loose. It works until somebody bumps into you.

A builder would solve it with a jaw: a plate that closes behind the piece. It has two jobs. **Open**, so that a piece can get in or out. **Closed**, for everything else.

You could put a motor on it. You know how: a gear ratio, a homing routine or an absolute encoder, gains, a profile, a tolerance. All that, to choose between two places. And what would the motor do for most of the match? Push against a stop, and get warm.

A **pneumatic cylinder** is a tube with a piston in it. Let air in at one end, and the piston slides until it hits the other end. It stays there, still pushing, for as long as the air is there. Nothing gets warm. Its two places are the two ends of the tube.

| | Motor | Cylinder |
|---|---|---|
| Can stop | Anywhere | At the two ends |
| Knows where it is | Yes, with an encoder | No |
| Holding still against a force | Costs current, and heat | Costs almost nothing |
| Speed | You choose, in every loop | A screw on the cylinder, set with a screwdriver |
| Needs | One controller | A compressor, a tank, a regulator, gauges, a hub, tubes, and a valve |
| Running out | A battery sags slowly | A tank can be empty in the middle of a match |

Look at the row "Needs." The first cylinder on a robot is expensive. It brings several kilograms of parts with it. The second one costs a valve and two tubes. That is why teams either have no air at all, or use it for four things.

> **When is air the right choice?**
>
> When the mechanism has exactly two places, must get there fast or hold on hard, and your robot can carry the parts. If anybody says "and maybe a bit in between," take a motor.

---

## 37.2 The Way the Air Goes

Follow it once, from the shop's air to the jaw:

```text
                                 STORED: up to 120 psi            | WORKING: up to 60 psi
                                                                  |
  shop air -> [compressor] -+-> [tank] -+- (gauge) --> [regulator] -+- (gauge) --> [valve] --> [cylinder]
                            |           |                         |                 |
                      relief valve    vent                        |             lets the old
                      opens at 125    (by hand)                   |             air out again
                                        |
                                   pressure switch
                                   and sensor -> the hub
```

Pressure is measured in **psi**, pounds per square inch, because that is what the gauges and the rules use. A gauge shows zero when the pressure is the same as in the room.

| Part | What it does | Who is in charge |
|---|---|---|
| **Compressor** | Pumps air into the tank | The hub, by itself |
| **Tank** | Stores it, so that the compressor does not have to keep up with the match | |
| **Relief valve** | Opens by itself if the pressure gets too high. The last line of defense | A spring. No electricity, no code |
| **Vent** | Lets everything out | **You**, by hand |
| **Pressure switch** | An electric switch that opens when the tank is full | The hub listens to it |
| **Pressure sensor** | Tells the hub how many psi are in the tank | The hub, and then your code |
| **Regulator** | Lets air through until the other side has 60 psi, and then stops | A knob, and a person |
| **Valve** (solenoid) | Sends the working air into the cylinder, or lets it out | Your code |
| **Hub** (Pneumatic Hub) | Powers the compressor and the valves, on the CAN bus | The roboRIO |

Only one row in that table belongs to your code. That is on purpose. The things that keep people safe are a spring, a switch, and a hand, and a bug cannot break any of them.

> **Rules, and which season they come from**
>
> These limits are from the **2026** game manual, Section 8.8, and the 2026 inspection checklist. The rule numbers and the details can change every January, so look them up in your own season's manual before you build:
>
> | Rule in 2026 | What it says, in short |
> |---|---|
> | R801, R803 | Only the kinds of parts on the list, and never modified ones. No drilling, no filing, no paint |
> | R806 | One compressor, on the robot. All of the robot's air comes from it |
> | R807 | Stored pressure: at most 120 psi |
> | R808 | Working pressure: at most 60 psi, through one relieving regulator |
> | R810 | A gauge on each side of the regulator, where everybody can read them |
> | R811 | A relief valve at the compressor, set to 125 psi |
> | R812 | The pressure switch or the sensor is wired so that the compressor stops by itself |
> | R813 | A vent that lets out all of the air, easy to see and to reach |
> | R814 | Never join the outputs of several valves |
>
> An inspector will ask you to fill the tank, watch the compressor stop, open the vent, and show two gauges at zero.

### The hub

We use a **REV Pneumatic Hub**, called PH in the documentation. It has 16 channels for valves, a port for the compressor, one for the pressure switch, and two for pressure sensors. It ships with CAN ID 1. That does not clash with your drive motor number 1, because it is a different kind of device from a different maker (Section 28.4).

The hub fills the tank by itself: compressor on while the switch says "not full," and off when it says "full." You met that in Chapter 22. It is **bang-bang control**, and here it is just right, because half a compressor makes no sense.

The switch adds one refinement. It turns the compressor off at around 115 psi, and on again only at around 90. (Yours will have its own numbers. You will read them off a gauge in Section 37.10.) If both were 115, then the first little hiss would turn it on, a second later it would be off, and so on through the whole match. The gap between the two numbers is called **hysteresis**. Your thermostat at home has one, too.

> **"We have the older one from CTRE"**
>
> The Pneumatics Control Module, or PCM, does the same job with 8 channels. In the code, `PneumaticsModuleType.REVPH` becomes `PneumaticsModuleType.CTREPCM`, and its CAN ID is normally 0. It has no port for a pressure sensor, so WPILib always reports 0 psi. Then you have to use the pressure switch for your warning, instead of the number.

> **Check yourself**
>
> The regulator is set to 60. The gauge on the tank shows 45. What does the gauge behind the regulator show? And can the jaw still open?

> **Answer**
>
> About 45. A regulator can hold air back, but it cannot make any. The jaw opens if 45 psi are enough to beat its spring. It opens more slowly, and at some point it does not open at all.

---

## 37.3 How Strong, and How Hungry?

Two numbers decide whether a cylinder fits your robot: its **force**, and the **air** it uses. You can work out both before you buy it.

Our example cylinder has a piston with a diameter of 0.75 inches (that is called its **bore**), and it moves 4 inches (its **stroke**).

### Force

Pressure is force on every square inch. So count the square inches:

- The piston is a circle: π × (0.75 ÷ 2)² = **0.44 square inches**.
- At 60 psi, every square inch gets 60 pounds: 0.44 × 60 = **26.5 pounds**.

That is 118 newtons, or the weight of 12 kilograms. It arrives in about a seventh of a second. Now imagine a finger between the jaw and the frame.

In our jaw, the spring pushes back while the air pushes, so what is left at the jaw is less. How much less is in the data sheet of the cylinder.

And look at the formula: the diameter is **squared**. A cylinder with twice the bore is four times as strong. It also needs four times the air.

### Air

Every time the jaw opens, the cylinder fills up with air at 60 psi. When it closes, that air goes out into the room with a hiss, and it is gone.

- The cylinder holds 0.44 × 4 = 1.77 cubic inches. That is **0.03 liters**.
- The tank holds **0.6 liters**.

If the pressures were the same, one stroke would take 0.03 ÷ 0.6, or one twentieth, of the tank. But what does "60 psi" mean here? A gauge shows zero in a room full of air, and there is air in that room: 14.7 psi of it. For a question about **how much** air there is, you have to count that, too. So the cylinder is filled to 60 + 14.7 = 74.7 psi:

0.03 × 74.7 ÷ 0.6 = **3.7 psi** less in the tank for every time the jaw opens.

| Question | Answer |
|---|---|
| The tank starts at 115 psi. How far down is still fine? | To 60. Below that, the regulator has nothing to hold back, and everything gets weaker |
| How many strokes is that? | (115 - 60) ÷ 3.7 = **14**, without any compressor |
| How many does one routine from Chapter 36 need? | You will see it in Section 37.8 |

Fourteen is plenty for a jaw. If your answer is three, you have a problem. The way out is a smaller cylinder, a shorter stroke, a second tank, or a motor. It is not "the compressor will do it." A small compressor can easily need half a minute or more to fill an empty tank.

> **This is Boyle's law**
>
> For the same air at the same temperature, pressure times volume does not change. Squeeze it into half the space, and the pressure doubles. You have to use the pressure **with** the room's 14.7 psi in it. Engineers call that absolute pressure (psia), and the one on the gauge, gauge pressure (psig). Forgetting the 14.7 is the most popular mistake in this kind of math.

---

## 37.4 When the Power Goes Away

A **solenoid** is a coil of wire that turns into a magnet when current flows through it. In a pneumatic valve, that magnet moves a small slider, and the slider decides where the air goes. People say "the solenoid" when they mean the whole valve. So does WPILib.

There are two kinds, and the difference is not how they work. It is **what they do when nobody is telling them anything**:

- A **single solenoid** has one coil and a spring. Current on: one position. Current off: the spring pushes it back to the other.
- A **double solenoid** has two coils and no spring. A short push from one coil moves it one way, and from the other coil, back. No current: it stays where it was last.

When the robot is disabled, the hub turns every valve off. So does a dead battery, a loose CAN cable, or the end of the match. A single solenoid goes home. A double solenoid stays.

The **cylinder** has the same choice, one step later. Some have air on one side and a spring on the other. Others have air on both sides, and one of them is always connected.

| Valve | Cylinder | Robot disabled, tank full | Tank empty |
|---|---|---|---|
| Single | Air out, spring back | Goes home | Goes home |
| Single | Air both ways | Goes home, pushed by air | Goes limp |
| Double | Air both ways | **Stays**, and keeps pushing | Goes limp |

Neither one is "the safe one." Ask what your mechanism **should** do. For the jaw:

| | Air opens it, spring closes it | Air closes it, spring opens it |
|---|---|---|
| Disabled with a piece | Keeps the piece | Drops the piece |
| Air runs out in the match | Keeps the piece, and can never score it | Drops everything it picks up |
| Fingers in the jaw when somebody disables | **The jaw closes on them**, with the force of a spring | The jaw lets go |
| Grip | As strong as the spring | As strong as 60 psi |

You see that every column has a bad row. We take the first column: one single solenoid, and a cylinder with a spring that closes the jaw. We want to keep the piece, and a spring is weaker than air. But we write the bad row onto the fact sheet, and it becomes a rule in Section 37.10: disabling this robot **moves** something.

> **Do this for every mechanism, before it is built**
>
> Make a table with three rows: disabled, no air, and the first moment after enabling. Fill it in together with the people who build it. Swapping a valve on paper takes a minute.

### What about double solenoids?

You will meet them on most robots with air, because cylinders with air on both sides are strong both ways. WPILib has a class for them. It takes two channels, and it has three values:

```java
DoubleSolenoid hook = new DoubleSolenoid(1, PneumaticsModuleType.REVPH, 1, 2);   // the hub's CAN ID, then two channels

hook.set(DoubleSolenoid.Value.kForward);   // the first channel is on
hook.set(DoubleSolenoid.Value.kReverse);   // the second channel is on
hook.set(DoubleSolenoid.Value.kOff);       // both off, and the valve stays where it is
```

`kOff` does **not** mean "go back," and it does not mean "no air." It means "no current." The cylinder keeps pushing where it pushed before. You will write a class with one in Practice 4.

> **There is a button on the valve**
>
> Most valves have a small button, so that you can move them by hand, with no power at all. Builders love it. It also means that a robot that is **switched off** can still move a cylinder at full force, if there is air in the tank. Vent first.

> **Check yourself**
>
> A team has a hook that holds the robot up at the end of the match, when everything is disabled. Which valve? Another team has a brake that should stop the elevator from falling when the power is gone. Which valve, and what should the air do: put the brake on, or take it off?

> **Answer**
>
> The hook needs a double solenoid, because it must stay where it is. (And something that holds without air, if the robot is going to hang there for a while.) The brake needs a single one, and the spring puts the brake **on**. The air takes it off. Then the brake works when the power goes, when the air goes, and when a tube comes loose. Trucks and trains do it this way.

---

## 37.5 The Tank Reports

Time to write code. Start a branch: `git checkout -b pneumatics`.

First, the air itself. This subsystem is unusual, because there is nothing to command. The hub fills the tank, whether you ask for it or not. What is left for your program is to **watch**, and to tell somebody before it is too late.

Make a package `frc.robot.subsystems.pneumatics`. The facts first, in `PneumaticsConstants.java`:

```java
package frc.robot.subsystems.pneumatics;

/** Facts about the robot's compressed air (Chapter 37). EXAMPLE numbers: yours come from your fact sheet. */
public final class PneumaticsConstants {
    private PneumaticsConstants() {}

    // The Pneumatic Hub leaves the factory with this one.
    public static final int HUB_CAN_ID = 1;

    // The regulator lets this much through to the valves. The rules allow no more.
    public static final double WORKING_PSI = 60.0;
    // The switch turns the compressor back on at about 90. If we ever see less than this, something is wrong.
    public static final double LOW_PSI = 80.0;
}
```

Then the interface, `PneumaticsIO.java`:

```java
package frc.robot.subsystems.pneumatics;

import org.littletonrobotics.junction.AutoLog;

/** The compressor and the tank (Section 37.5). There is nothing to command: the hub fills the tank by itself. */
public interface PneumaticsIO {
    @AutoLog
    public static class PneumaticsIOInputs {
        public boolean compressorOn = false;
        public double compressorAmps = 0.0;
        // What the pressure switch says: true until the tank is full.
        public boolean tankNotFull = false;
        // What the pressure sensor says about the tank. Not a number until somebody has measured.
        public double tankPsi = Double.NaN;
    }

    /** Read the hub into {@code inputs}. */
    public default void updateInputs(PneumaticsIOInputs inputs) {}
}
```

It has no method that does something, only one that reads. And one field starts with a strange value.

### New Java: a number that is not a number

What should `tankPsi` be before anybody has measured it? For the other inputs, we wrote `0.0` and did not think about it. Here, zero is a real answer: an empty tank. If the hub is not there at all, "the tank is empty" would be a lie, and somebody would go and look for a leak.

A `double` has a special value for this. You saw it once, in Chapter 10: `0.0 / 0.0` does not crash. It gives `NaN`, **not a number**. You can also write it yourself, as `Double.NaN`. It means "there is no answer."

`NaN` behaves like nothing else in Java. **Every comparison with it is false:**

```java
double psi = Double.NaN;

psi < 80.0           // false
psi > 80.0           // false
psi == Double.NaN    // false! It is not even equal to itself
Double.isNaN(psi)    // true: this is how you ask
```

And it spreads. `NaN + 1` is `NaN`, and so is the average of a thousand good numbers and one `NaN`.

The dangerous part is that it is so quiet. Think of a warning that says `if (psi < 80.0)`. For `NaN`, it stays off. No hub, no pressure, no warning. So you have to ask the question the other way around. Not "is it bad?" but "**do I know that it is good?**"

```java
psi > -10.0 && psi < 150.0      // NaN: false. We do not know that it is good
!(psi <= -10.0 || psi >= 150.0) // NaN: true! The same thing for every real number, and wrong for this one
```

In school math, the two lines mean the same. In Java, they do not.

> **Where does a NaN come from on a real robot?**
>
> From exactly the case that we want to catch. WPILib works out the pressure by dividing the sensor's voltage by the hub's supply voltage. If the hub does not answer, both are 0, and 0.0 ÷ 0.0 is `NaN`. If the hub is there, but the **sensor** is unplugged, the voltage is 0, and the formula says **-25 psi**. Two broken cables, two different kinds of nonsense. Our check has to refuse both.

### The real hub

`PneumaticsIORevHub.java`:

```java
package frc.robot.subsystems.pneumatics;

import edu.wpi.first.wpilibj.Compressor;
import edu.wpi.first.wpilibj.PneumaticsModuleType;

/** The real compressor, on a REV Pneumatic Hub (Section 37.5). */
public class PneumaticsIORevHub implements PneumaticsIO, AutoCloseable {
    // This object also tells the hub to obey the pressure switch: on until the tank is full, and then off.
    private final Compressor compressor = new Compressor(PneumaticsConstants.HUB_CAN_ID, PneumaticsModuleType.REVPH);

    @Override
    public void updateInputs(PneumaticsIOInputs inputs) {
        inputs.compressorOn = compressor.isEnabled();
        inputs.compressorAmps = compressor.getCurrent();
        inputs.tankNotFull = compressor.getPressureSwitchValue();
        inputs.tankPsi = compressor.getPressure();   // from the sensor on the hub's analog port 0
    }

    @Override
    public void close() {
        compressor.close();
    }
}
```

- **`new Compressor(...)`** takes the hub's CAN ID and the kind of hub. Just by being created, it tells the hub to obey the pressure switch. There is a method to stop that, and WPILib's documentation recommends not to touch it.
- **`isEnabled()`** means "is it running right now?" It has nothing to do with enabling the robot. But the hub runs the compressor only while the robot **is** enabled.
- **`getPressureSwitchValue()`** is `true` while the tank is **not** full. The name does not tell you that, so ours does.
- **`getPressure()`** reads the REV analog pressure sensor on the hub's analog port 0.
- **`AutoCloseable`** and `close()` are for the tests. You will see why in Section 37.9.

### The subsystem

`Pneumatics.java`:

```java
package frc.robot.subsystems.pneumatics;

import edu.wpi.first.wpilibj.Alert;
import edu.wpi.first.wpilibj.Alert.AlertType;
import edu.wpi.first.wpilibj2.command.SubsystemBase;
import org.littletonrobotics.junction.Logger;

/** Watches the robot's compressed air. It has no commands, because the hub does the work (Section 37.5). */
public class Pneumatics extends SubsystemBase {
    // An empty tank reads 0, and the relief valve opens at 125. Anything far outside is not a pressure.
    private static final double LOWEST_BELIEVABLE_PSI = -10.0;
    private static final double HIGHEST_BELIEVABLE_PSI = 150.0;

    private final PneumaticsIO io;
    private final PneumaticsIOInputsAutoLogged inputs = new PneumaticsIOInputsAutoLogged();

    private final Alert sensorAlert = new Alert(
        "No believable tank pressure. Check the Pneumatic Hub (CAN " + PneumaticsConstants.HUB_CAN_ID
            + ") and the pressure sensor's cable.",
        AlertType.kError);
    private final Alert lowAlert = new Alert(
        "Tank below " + PneumaticsConstants.LOW_PSI + " psi. Fill it, or look for a leak.", AlertType.kWarning);

    public Pneumatics(PneumaticsIO io) {
        this.io = io;
    }

    @Override
    public void periodic() {
        io.updateInputs(inputs);
        Logger.processInputs("Pneumatics", inputs);

        boolean believable = isBelievable(inputs.tankPsi);
        sensorAlert.set(!believable);
        lowAlert.set(believable && inputs.tankPsi < PneumaticsConstants.LOW_PSI);
    }

    /** Could this be a real pressure? False for NaN, and for what the sensor "reads" when it is unplugged. */
    static boolean isBelievable(double psi) {
        return psi > LOWEST_BELIEVABLE_PSI && psi < HIGHEST_BELIEVABLE_PSI;
    }

    /** For tests: is the sensor error showing? */
    boolean isSensorAlertOn() {
        return sensorAlert.get();
    }

    /** For tests: is the low pressure warning showing? */
    boolean isLowAlertOn() {
        return lowAlert.get();
    }
}
```

You know this shape from `RoboRio` in Chapter 27: a subsystem that only watches. The new part is the order of the two questions. First: do I believe the sensor? Only then: is the tank low? If the first answer is no, there is **one** alert, and it is the right one.

And why 80? The compressor comes back on at about 90. A healthy robot hardly ever gets below that. So 80 does not mean "normal, but a bit low." It means "a leak, a compressor that does not run, or a jaw that is moving far too often."

Build. Nobody uses these classes yet, so nothing changes. Commit: `Ch37: Watch the tank`.

> **Check yourself**
>
> Somebody writes `inputs.tankPsi = Math.max(0.0, compressor.getPressure());`, to get rid of the ugly negative numbers. What have they broken?

> **Answer**
>
> The unplugged sensor. Its -25 becomes 0, which is a believable pressure, so the alert says "fill it, or look for a leak," and the team looks for a leak that is not there. (`Math.max` with a `NaN` gives `NaN`, so the missing hub would still be found.) Do not clean up a measurement before you have looked at it.

---

## 37.6 The Jaw

When should the jaw be open? You already have the answer in your program. `Intake` knows what it is doing:

| The intake is | The jaw should be |
|---|---|
| `EMPTY` | Closed. Nothing sticks out, and the valve needs no power |
| `TAKING_IN` | **Open** |
| `HOLDING` | Closed |
| `EJECTING` | **Open** |

So the jaw does not need buttons, or commands inside the routines. It can simply **follow** the intake. Add a method to `Intake.java`, above `getState()`:

```java
    /** Is a piece on its way in or out? Then the jaw must not be in the way (Section 37.6). */
    public boolean needsOpenJaw() {
        return state == State.TAKING_IN || state == State.EJECTING;
    }
```

Then a package `frc.robot.subsystems.jaw`. `JawConstants.java`:

```java
package frc.robot.subsystems.jaw;

/** Facts about the jaw (Chapter 37). EXAMPLE numbers for a pretend robot: yours come from your fact sheet. */
public final class JawConstants {
    private JawConstants() {}

    // The numbered pair of terminals on the hub, from 0 to 15.
    public static final int VALVE_CHANNEL = 0;

    // From one end to the other. Measure it in a slow-motion video (Section 37.10).
    public static final double MOVE_SECONDS = 0.15;
}
```

`JawIO.java`:

```java
package frc.robot.subsystems.jaw;

import org.littletonrobotics.junction.AutoLog;

/** The valve that opens the jaw. Air opens it, and a spring closes it (Section 37.6). */
public interface JawIO {
    @AutoLog
    public static class JawIOInputs {
        // Does the hub power the valve? This is NOT whether the jaw has moved: nothing measures that.
        public boolean valveOn = false;
        // The hub found a short circuit, and turned the channel off to protect itself.
        public boolean valveShorted = false;
    }

    /** Read what the hub says about the valve into {@code inputs}. */
    public default void updateInputs(JawIOInputs inputs) {}

    /** True sends air into the cylinder. False lets it out, and the spring closes the jaw. */
    public default void setOpen(boolean open) {}
}
```

Read the comment on `valveOn` twice. It is the biggest difference from everything that you built in Chapter 35. There, an input told you what **is**. Here, it tells you what you **asked for**. If the tube has come off, `valveOn` is `true`, and the jaw has not moved.

`JawIOSolenoid.java`, for the real one:

```java
package frc.robot.subsystems.jaw;

import edu.wpi.first.wpilibj.PneumaticsModuleType;
import edu.wpi.first.wpilibj.Solenoid;
import frc.robot.subsystems.pneumatics.PneumaticsConstants;

/** The real valve: a single solenoid on the REV Pneumatic Hub (Section 37.6). */
public class JawIOSolenoid implements JawIO, AutoCloseable {
    private final Solenoid valve =
        new Solenoid(PneumaticsConstants.HUB_CAN_ID, PneumaticsModuleType.REVPH, JawConstants.VALVE_CHANNEL);

    @Override
    public void updateInputs(JawIOInputs inputs) {
        inputs.valveOn = valve.get();
        inputs.valveShorted = valve.isDisabled();
    }

    @Override
    public void setOpen(boolean open) {
        valve.set(open);
    }

    @Override
    public void close() {
        valve.close();
    }
}
```

`Solenoid` takes the hub's CAN ID, the kind of hub, and the channel. `set(true)` sends current through the coil. That is all there is.

### The subsystem

`Jaw.java`:

```java
package frc.robot.subsystems.jaw;

import edu.wpi.first.math.filter.Debouncer;
import edu.wpi.first.math.filter.Debouncer.DebounceType;
import edu.wpi.first.wpilibj.Alert;
import edu.wpi.first.wpilibj.Alert.AlertType;
import edu.wpi.first.wpilibj.DriverStation;
import edu.wpi.first.wpilibj2.command.Command;
import edu.wpi.first.wpilibj2.command.SubsystemBase;
import java.util.function.BooleanSupplier;
import org.littletonrobotics.junction.Logger;

/** The jaw around the rollers. Air opens it, and a spring closes it (Section 37.6). */
public class Jaw extends SubsystemBase {
    /** Where the jaw should be by now. Nothing on the robot measures it. */
    public enum Position { CLOSED, MOVING, OPEN }

    private final JawIO io;
    private final JawIOInputsAutoLogged inputs = new JawIOInputsAutoLogged();
    private final Debouncer hadTimeToMove = new Debouncer(JawConstants.MOVE_SECONDS, DebounceType.kBoth);
    private final Alert shortAlert = new Alert(
        "Jaw valve (channel " + JawConstants.VALVE_CHANNEL + ") has a short circuit. The hub has turned it off.",
        AlertType.kError);
    private Position position = Position.CLOSED;

    /**
     * @param io the valve
     * @param shouldBeOpen asked in every loop, as long as no other command needs the jaw
     */
    public Jaw(JawIO io, BooleanSupplier shouldBeOpen) {
        this.io = io;
        setDefaultCommand(run(() -> io.setOpen(shouldBeOpen.getAsBoolean())).withName("Follow The Intake"));
    }

    @Override
    public void periodic() {
        io.updateInputs(inputs);
        Logger.processInputs("Jaw", inputs);
        shortAlert.set(inputs.valveShorted);

        if (DriverStation.isDisabled()) {
            io.setOpen(false);   // or the jaw would jump at the next enable, before any command has run
        }

        position = estimate(inputs.valveOn, hadTimeToMove.calculate(inputs.valveOn));
        Logger.recordOutput("Jaw/Position", position);
    }

    /**
     * Where should the jaw be by now?
     *
     * @param valveOn whether the valve is powered now
     * @param valveOnForAWhile the same answer, but only after it has stayed the same long enough
     */
    static Position estimate(boolean valveOn, boolean valveOnForAWhile) {
        if (valveOn != valveOnForAWhile) {
            return Position.MOVING;
        }
        return valveOn ? Position.OPEN : Position.CLOSED;
    }

    /** Hold it open, whatever the intake is doing. */
    public Command open() {
        return run(() -> io.setOpen(true)).withName("Open Jaw");
    }

    /** Where the jaw should be by now, if there is air. */
    public Position getPosition() {
        return position;
    }
}
```

Walk through it:

- **The default command** asks `shouldBeOpen` in every loop, and passes the answer on. The jaw does not know that there is an intake. It gets a `BooleanSupplier` (Chapter 19), and `RobotContainer` decides where the answer comes from.
- **`open()`** is for a person, when a piece is stuck, and for the first test on the real robot. While it runs, the default command waits. When it ends, the jaw follows the intake again.
- **`Position`** is an **estimate**. The jaw needs about 0.15 seconds to move, so for that long after a change, the answer is `MOVING`. The `Debouncer` that you know from the CAN alerts does the counting: it says "yes" only after the valve has been on for 0.15 seconds without a break. It would say `OPEN` with an empty tank as well. If you really have to know, you need a sensor. Many cylinders can carry a small magnetic switch at each end.
- **The lines about being disabled** need a closer look.

### The jump

The robot is disabled while it lets go of a piece. The hub turns the valve off, and the spring closes the jaw. Good. But the last thing that your program said to the hub was "open," and nobody has taken it back. Ten seconds later, with a student's hand at the jaw, somebody enables. The hub is allowed to power the valve again, and it still has its order.

The default command would correct that, a moment later. A cylinder does not need more than a moment.

So while the robot is disabled, `periodic()` keeps saying "closed." When the robot is enabled, the jaw starts from where it already is. Motors get this for free, because a motor that is told something at the moment of enabling starts slowly. A valve does not know how.

> **The moment of enabling, in one sentence**
>
> For everything with air, make sure that **nothing moves just because the robot was enabled**.

Build. Still 100 green tests. Commit: `Ch37: A jaw that follows the intake`.

---

## 37.7 Pretend Air

Now the simulator needs a tank, a compressor, and a jaw that is really in the way. It is Section 37.3 again, as code. `PretendAir.java`, in the `pneumatics` package:

```java
package frc.robot.subsystems.pneumatics;

import edu.wpi.first.wpilibj.DriverStation;

/** Simulator only: the air in a pretend tank, and a pretend compressor that fills it (Section 37.7). */
public class PretendAir {
    // Air that is just lying around has this pressure, although every gauge calls it zero.
    private static final double ATMOSPHERE_PSI = 14.7;
    private static final double TANK_LITERS = 0.6;
    // How much of the shop's air the compressor pushes into the tank. A guess, for a small one.
    private static final double COMPRESSOR_LITERS_PER_SECOND = 0.15;
    // The pressure switch: off when full, and on again only when quite a bit is gone.
    static final double SWITCH_OFF_PSI = 115.0;
    static final double SWITCH_ON_PSI = 90.0;

    // Somebody filled the tank before the match.
    private double tankPsi = SWITCH_OFF_PSI;
    private boolean notFull = false;
    private boolean ventOpen = false;

    /** Turn the red handle: all the air leaves, and none stays in until somebody closes it again. */
    public void openVent() {
        ventOpen = true;
        tankPsi = 0.0;
    }

    /** Close the red handle. */
    public void closeVent() {
        ventOpen = false;
    }

    /** What the gauge on the tank shows. */
    public double getTankPsi() {
        return tankPsi;
    }

    /** What the gauge behind the regulator shows: never more than the regulator lets through. */
    public double getWorkingPsi() {
        return Math.min(tankPsi, PneumaticsConstants.WORKING_PSI);
    }

    /** Fill this much space in a cylinder with air from the tank. */
    public void use(double liters) {
        double litersAtNoPressure = liters * (getWorkingPsi() + ATMOSPHERE_PSI) / ATMOSPHERE_PSI;
        tankPsi = Math.max(0.0, tankPsi - litersAtNoPressure * ATMOSPHERE_PSI / TANK_LITERS);
    }

    /** What the pressure switch says. */
    boolean isNotFull() {
        return notFull;
    }

    /** The compressor runs only on an enabled robot, and only until the switch says stop. */
    boolean isCompressorOn() {
        return notFull && DriverStation.isEnabled();
    }

    /** One loop of a pretend life. */
    void update(double seconds) {
        if (tankPsi >= SWITCH_OFF_PSI) {
            notFull = false;
        } else if (tankPsi <= SWITCH_ON_PSI) {
            notFull = true;
        }
        if (isCompressorOn() && !ventOpen) {
            tankPsi += COMPRESSOR_LITERS_PER_SECOND * seconds * ATMOSPHERE_PSI / TANK_LITERS;
        }
    }
}
```

- **`use()`** is the hand math. How much air is that, as it would lie around in the room? Take that much out of the tank. The 14.7 cancels out in the end, just as it did on paper, but written like this, you can see why it belongs there.
- **`update()`** has the hysteresis in it: two `if`s, and between 90 and 115, neither of them is true, so `notFull` keeps its last answer.
- The tank starts **full**. That is a promise that somebody has to keep in the pit. You will break it in the next section.
- `openVent()` lets the air out at once. A real one takes a few seconds, and it is loud.

`PneumaticsIOSim.java`:

```java
package frc.robot.subsystems.pneumatics;

/** A pretend hub that watches the pretend air (Section 37.7). */
public class PneumaticsIOSim implements PneumaticsIO {
    private static final double LOOP_SECONDS = 0.02;
    // A guess, for a small compressor.
    private static final double COMPRESSOR_AMPS = 8.0;

    private final PretendAir air;

    public PneumaticsIOSim(PretendAir air) {
        this.air = air;
    }

    @Override
    public void updateInputs(PneumaticsIOInputs inputs) {
        air.update(LOOP_SECONDS);
        inputs.compressorOn = air.isCompressorOn();
        inputs.compressorAmps = inputs.compressorOn ? COMPRESSOR_AMPS : 0.0;
        inputs.tankNotFull = air.isNotFull();
        inputs.tankPsi = air.getTankPsi();
    }
}
```

And `JawIOSim.java`, in the `jaw` package:

```java
package frc.robot.subsystems.jaw;

import edu.wpi.first.math.MathUtil;
import edu.wpi.first.wpilibj.DriverStation;
import frc.robot.subsystems.intake.PretendGame;
import frc.robot.subsystems.pneumatics.PretendAir;

/** A pretend jaw: a spring that closes it, and pretend air that opens it (Section 37.7). */
public class JawIOSim implements JawIO {
    private static final double LOOP_SECONDS = 0.02;
    // What the cylinder swallows on its way from one end to the other (Section 37.3).
    static final double CYLINDER_LITERS = 0.03;
    // With less than this behind it, the piston cannot beat the spring.
    private static final double SPRING_PSI = 30.0;

    private final PretendAir air;
    private final PretendGame game;
    private boolean valveOn = false;
    // 0 is closed, and 1 is all the way open.
    private double opening = 0.0;

    /**
     * @param air what the valve lets into the cylinder
     * @param game wants to know whether a piece can get in or out
     */
    public JawIOSim(PretendAir air, PretendGame game) {
        this.air = air;
        this.game = game;
    }

    @Override
    public void updateInputs(JawIOInputs inputs) {
        boolean powered = valveOn && DriverStation.isEnabled();   // a disabled robot powers no valve
        boolean pushing = powered && air.getWorkingPsi() > SPRING_PSI;

        double before = opening;
        double step = LOOP_SECONDS / JawConstants.MOVE_SECONDS;
        opening = MathUtil.clamp(opening + (pushing ? step : -step), 0.0, 1.0);
        if (opening > before) {
            air.use((opening - before) * CYLINDER_LITERS);
        }
        game.setJawOpen(opening >= 1.0);

        inputs.valveOn = powered;
        inputs.valveShorted = false;
    }

    @Override
    public void setOpen(boolean open) {
        valveOn = open;
    }
}
```

The jaw opens only if the valve has power **and** there is enough pressure to beat the spring. In every other case, the spring wins. It uses air while it opens, and none while it closes. And it tells the pretend game whether the way is free.

### The game gets a jaw

In `PretendGame.java`, a field below `robotIsLoaded`:

```java
    // Without a jaw, nothing is ever in the way (Section 37.7).
    private boolean jawOpen = true;
```

and two methods above `getScore()`:

```java
    /** The jaw tells us whether it is out of the way (Section 37.7). */
    public void setJawOpen(boolean open) {
        jawOpen = open;
    }

    /** Can a piece get in or out? */
    boolean isJawOpen() {
        return jawOpen;
    }
```

The rollers in `IntakeIOSim.java` ask before they move a piece. One `if` changes:

```java
        // And nothing gets past a closed jaw: the rollers just rub on it (Section 37.7).
        if (game.isJawOpen() && (pieceRotations > 0.0 || game.isPieceInReach())) {
```

Because `jawOpen` starts as `true`, Chapter 36's `IntakeTest`, which has no jaw, does not notice any of this.

### In `RobotContainer`

Two fields, below `superstructure`:

```java
    private final Pneumatics pneumatics;
    private final Jaw jaw;
```

and the tank, below `pretendGame`:

```java
    // The simulated tank, full of simulated air (Section 37.7).
    private final PretendAir pretendAir = new PretendAir();
```

In the constructor, right after `intake = new Intake(intakeIO);`:

```java
        PneumaticsIO pneumaticsIO = switch (mode) {
            case REAL -> new PneumaticsIORevHub();
            case SIM -> new PneumaticsIOSim(pretendAir);
            case REPLAY -> new PneumaticsIO() {};
        };
        pneumatics = new Pneumatics(pneumaticsIO);

        JawIO jawIO = switch (mode) {
            case REAL -> new JawIOSolenoid();
            case SIM -> new JawIOSim(pretendAir, pretendGame);
            case REPLAY -> new JawIO() {};
        };
        jaw = new Jaw(jawIO, intake::needsOpenJaw);
```

`intake::needsOpenJaw` is the wire between the two. Neither class knows the other one.

The operator gets a way to open it by hand. In `configureOperatorBindings()`, with the other teleop buttons:

```java
        operator.b().and(teleop).whileTrue(jaw.open());
```

and at the end, with the ones for Test mode:

```java
        // Before the jaw may follow the intake: does it open, and does it close by itself? (Section 37.10)
        operator.x().and(test).whileTrue(jaw.open());
```

Add both lines to the table in the Javadoc of `configureBindings()`:

```text
     * Teleop         B              Open the jaw (hold)
     * Test           X              Open the jaw (hold)
```

And a door for the tests, next to `getPretendGame()`:

```java
    /** For tests: the simulated tank, to let the air out. */
    PretendAir getPretendAir() {
        return pretendAir;
    }
```

The new imports are the four `Jaw` classes (`Jaw`, `JawIO`, `JawIOSim`, `JawIOSolenoid`) and five from the `pneumatics` package (`Pneumatics`, `PneumaticsIO`, `PneumaticsIORevHub`, `PneumaticsIOSim`, `PretendAir`).

Build. **100 tests, all green.** Commit: `Ch37: Pretend air, and a jaw in the way`.

> **Stop and look at what you did not change**
>
> `AutoRoutines` has not changed, and no path has. But the routines score, and the piece now has to get past a jaw. How? Remember Fact 1 from Section 36.3: an auto owns every subsystem that it **touches**. The routines never mention the jaw, so they do not own it, and its default command keeps running through the whole autonomous period. If you had added "open the jaw" as a step, you would have had to add it in five places, and in every routine that anybody writes after you.

---

## 37.8 Watch It, and Then Let the Air Out

Start the simulator, and connect AdvantageScope, as in Section 36.7. In a line graph, put `Pneumatics` > `TankPsi` on the **Left Axis**. Then drag `Intake` > `State` and `Jaw` > `Position` from `RealOutputs` into the **Discrete Fields**. Do this **before** the run. A field that you add afterward shows only its last value.

1. In the simulator's **FMS** window, set the **Alliance Station** to **Blue 1**. Then choose **Disabled** in the **Robot State** window.
2. Press the driver's **Back**, to set up the game.
3. In Elastic, choose **First, Left, Right**.
4. Select **Autonomous**, and wait 15 seconds.

Two pieces, as before. Compare the times:

| | Chapter 36 | With the jaw |
|---|---|---|
| First point | 3.6 s | 3.8 s |
| Second point | 10.6 s | 10.9 s |
| Folded up again | 12.8 s | 13.1 s |

Each time the robot lets go, the piece waits until the jaw is out of the way. That costs about 0.16 seconds, twice. Now look at the tank. It starts at 115 psi and ends at 107.5. That is **two** strokes of 3.7 psi each, although the jaw had three reasons to open: let go, take in, and let go. Look at the bar of `Jaw/Position` around 4 seconds after you enabled to see why. The robot goes from `EJECTING` straight to `TAKING_IN`, so the jaw simply stays open.

At 107.5, the compressor has not even started, because it waits for 90. Two strokes out of the fourteen from Section 37.3 are nothing to worry about.

### The operator's button

Disable. Choose **Teleoperated**, and hold the operator's **B**. `Jaw/Position` goes to `MOVING`, and then `OPEN`. While you hold it, choose **Disabled**. The jaw closes. Now keep B down, and choose **Teleoperated** again. The jaw opens at once.

Is that the jump from Section 37.6? Not quite. The program has not remembered anything. Somebody is asking for an open jaw at this very moment, with a thumb. But for the finger in the jaw, there is no difference. So the drive team gets a rule as well: **nobody touches a controller while somebody enables.**

### Now forget to fill the tank

Somebody was in a hurry in the pit. In `PretendAir`, change the start of the tank for a moment:

```java
    private double tankPsi = 0.0;   // nobody filled it
```

Run the same routine. Before you do, predict: how many points?

**One**, at 11.5 seconds, and it is the **first** piece. Here is what happens:

- The compressor starts at the moment you enable, and not a second before.
- At 3.6 seconds, the robot is at the bin with its elevator up. The tank has 13 psi, and the spring needs 30. The rollers push against a closed jaw for a second, and then `Score` gives up. The bar of `Jaw/Position` says `OPEN` all the same. It is only an estimate, and it knows nothing about the tank.
- The robot drives to the second piece, but it still has its first one. So `Grab` does nothing, and it drives back.
- The tank has 42 psi now. The jaw opens, a little weakly, and the first piece falls into the bin.

Nothing crashed. There is no error in the console. There was a yellow line on the dashboard, "Tank below 80.0 psi," **before the match**, when the robot was standing there disabled. That line was the whole reason for Section 37.5. Is somebody on your drive team reading it?

Put `SWITCH_OFF_PSI` back.

> **Air is part of the setup**
>
> The compressor runs only while the robot is enabled. So a robot that arrives at the field with an empty tank starts the match with an empty tank. Fill it in the pit or on the practice field, and check the gauge in the queue. It belongs on the same list as a fresh battery.

---

## 37.9 Tests: Eleven More

Four groups: the tank, the jaw, the real hub, and one more routine.

### The tank

`PneumaticsTest.java`, in `src/test/java/frc/robot/subsystems/pneumatics`:

```java
package frc.robot.subsystems.pneumatics;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.first.hal.HAL;
import edu.wpi.first.wpilibj.simulation.DriverStationSim;
import edu.wpi.first.wpilibj2.command.CommandScheduler;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The tank, its warnings, and the pretend air (Section 37.9). */
class PneumaticsTest {
    private static final double LOOP_SECONDS = 0.02;

    private final PretendAir air = new PretendAir();

    @BeforeEach
    void setUp() {
        HAL.initialize(500, 0);
        DriverStationSim.setEnabled(true);
        DriverStationSim.notifyNewData();
    }

    @AfterEach
    void tearDown() {
        CommandScheduler.getInstance().unregisterAllSubsystems();
        DriverStationSim.resetData();
        DriverStationSim.notifyNewData();
    }

    @Test
    void anUnpluggedSensorIsNotAPressure() {
        assertTrue(Pneumatics.isBelievable(0.0));
        assertTrue(Pneumatics.isBelievable(115.0));
        assertFalse(Pneumatics.isBelievable(-25.0), "what an unplugged sensor reads");
        assertFalse(Pneumatics.isBelievable(Double.NaN), "what a missing hub reads");
    }

    @Test
    void anEmptyTankShowsAWarningAndNotAnError() {
        Pneumatics pneumatics = new Pneumatics(new PneumaticsIOSim(air));
        pneumatics.periodic();
        assertFalse(pneumatics.isLowAlertOn());

        air.openVent();
        pneumatics.periodic();

        assertTrue(pneumatics.isLowAlertOn());
        assertFalse(pneumatics.isSensorAlertOn());
    }

    @Test
    void withoutAHubTheErrorShowsAndNotTheWarning() {
        Pneumatics pneumatics = new Pneumatics(new PneumaticsIO() {});
        pneumatics.periodic();

        assertTrue(pneumatics.isSensorAlertOn());
        assertFalse(pneumatics.isLowAlertOn(), "we do not know that it is low");
    }

    @Test
    void oneStrokeCostsWhatWeWorkedOutByHand() {
        air.use(0.03);

        assertEquals(115.0 - 3.7, air.getTankPsi(), 0.1);
    }

    @Test
    void theCompressorWaitsUntilQuiteABitIsGone() {
        air.update(LOOP_SECONDS);
        assertFalse(air.isCompressorOn(), "the tank is full");

        while (air.getTankPsi() > 95.0) {
            air.use(0.03);
        }
        air.update(LOOP_SECONDS);
        assertFalse(air.isCompressorOn(), "not full, but not low enough either");

        air.use(0.06);
        air.update(LOOP_SECONDS);
        assertTrue(air.isCompressorOn());

        while (air.isCompressorOn()) {
            air.update(LOOP_SECONDS);
        }
        assertEquals(115.0, air.getTankPsi(), 0.5);
    }
}
```

- The first test asks four questions of one small function. That is why `isBelievable` is `static` and by itself.
- **`withoutAHubTheErrorShowsAndNotTheWarning`** uses the empty interface, `new PneumaticsIO() {}`. It never writes `tankPsi`, so it stays `NaN`.
- **`oneStrokeCostsWhatWeWorkedOutByHand`** compares the simulator with your paper.
- **`theCompressorWaitsUntilQuiteABitIsGone`** walks through the hysteresis: full, a bit less, low, and full again.

### The jaw

`JawTest.java`, in `subsystems/jaw`:

```java
package frc.robot.subsystems.jaw;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.first.hal.HAL;
import edu.wpi.first.wpilibj.simulation.DriverStationSim;
import edu.wpi.first.wpilibj.simulation.SimHooks;
import edu.wpi.first.wpilibj2.command.CommandScheduler;
import frc.robot.subsystems.jaw.Jaw.Position;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The jaw's decisions, with a valve that only remembers what it was told (Section 37.9). */
class JawTest {
    private static final double LOOP_SECONDS = 0.02;

    /** A valve without a cylinder. It reports what it was told, and nothing else. */
    private static class FakeValve implements JawIO {
        private boolean told = false;

        @Override
        public void updateInputs(JawIOInputs inputs) {
            inputs.valveOn = told;
        }

        @Override
        public void setOpen(boolean open) {
            told = open;
        }
    }

    private final FakeValve valve = new FakeValve();
    private boolean pieceIsMoving = false;
    private Jaw jaw;

    @BeforeEach
    void setUp() {
        HAL.initialize(500, 0);
        SimHooks.pauseTiming();
        setEnabled(true);
        jaw = new Jaw(valve, () -> pieceIsMoving);
    }

    @AfterEach
    void tearDown() {
        CommandScheduler.getInstance().cancelAll();
        CommandScheduler.getInstance().unregisterAllSubsystems();
        DriverStationSim.resetData();
        DriverStationSim.notifyNewData();
        SimHooks.resumeTiming();
    }

    @Test
    void itFollowsTheIntakeAndIsGivenTimeToMove() {
        runFor(0.5);
        assertEquals(Position.CLOSED, jaw.getPosition());

        pieceIsMoving = true;
        runFor(0.1);
        assertTrue(valve.told);
        assertEquals(Position.MOVING, jaw.getPosition());

        runFor(0.2);
        assertEquals(Position.OPEN, jaw.getPosition());
    }

    @Test
    void disablingForgetsWhatItWasTold() {
        pieceIsMoving = true;
        runFor(0.5);
        assertTrue(valve.told);

        setEnabled(false);
        runFor(0.1);

        assertFalse(valve.told, "or it would jump at the next enable");
    }

    private static void setEnabled(boolean enabled) {
        DriverStationSim.setEnabled(enabled);
        DriverStationSim.notifyNewData();
    }

    private static void runFor(double seconds) {
        for (int loop = 0; loop < Math.round(seconds / LOOP_SECONDS); loop++) {
            CommandScheduler.getInstance().run();
            SimHooks.stepTiming(LOOP_SECONDS);
        }
    }
}
```

The fake valve remembers what it was told. `disablingForgetsWhatItWasTold` is the jump from Section 37.6, as a test.

### New Java: giving things back

Your tests hardly ever touch the classes for **real** hardware, such as `IntakeIOTalonFX`. They use fakes instead. But WPILib comes with a pretend Pneumatic Hub, `REVPHSim`, and with it, you can try `JawIOSolenoid` itself, without a robot. Is it the right channel? Does `true` really mean "on"?

There is one catch. When you create a `Solenoid` on channel 0, WPILib writes down that channel 0 is taken. Create a second one, and you get an exception. On a robot, that is a gift, because it catches two mechanisms on the same channel. In a test run, the second test finds the channel still taken by the first one.

So the first one has to give it back. `Solenoid` has a method for that, `close()`. You could call it at the end of the test. But what if an assertion fails in the middle? Then the last line never runs, and the **next** test fails too, for a reason that has nothing to do with it.

Java has a kind of `try` for exactly this:

```java
try (JawIOSolenoid valve = new JawIOSolenoid()) {
    valve.setOpen(true);
    // ... look at the result
}   // valve.close() has been called here, whatever happened in between
```

What you create in the round brackets is closed at the closing brace: after the last line, after a `return`, and after an exception. If there are several, they are closed in reverse order. It is called **try-with-resources**.

It works with every class that implements the interface `AutoCloseable`. That interface has one method, `close()`. It is a promise: "you can give me back." That is why our two classes for the real hub have it. All they do is pass the call on to the WPILib object that they own.

You have used this before without an explanation: the test in Chapter 36 that reads all path files has `try (Stream<Path> files = Files.walk(folder))`. An open folder has to be given back as well.

> **Do I need to close things on the robot?**
>
> No. The robot's valve lives as long as the program does. Closing is for things that you borrow for a while: files, network connections, and hardware in a test.

`RevHubTest.java`, next to `PneumaticsTest`:

```java
package frc.robot.subsystems.pneumatics;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.first.hal.HAL;
import edu.wpi.first.hal.util.AllocationException;
import edu.wpi.first.wpilibj.simulation.REVPHSim;
import frc.robot.subsystems.jaw.JawConstants;
import frc.robot.subsystems.jaw.JawIO.JawIOInputs;
import frc.robot.subsystems.jaw.JawIOSolenoid;
import frc.robot.subsystems.pneumatics.PneumaticsIO.PneumaticsIOInputs;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The two classes for the real hub, tried on WPILib's pretend hub (Section 37.9). */
class RevHubTest {
    private REVPHSim hub;

    @BeforeEach
    void setUp() {
        HAL.initialize(500, 0);
        hub = new REVPHSim(PneumaticsConstants.HUB_CAN_ID);
    }

    @AfterEach
    void tearDown() {
        hub.resetData();
    }

    @Test
    void openPowersTheRightChannel() {
        try (JawIOSolenoid valve = new JawIOSolenoid()) {
            JawIOInputs inputs = new JawIOInputs();

            valve.setOpen(true);
            valve.updateInputs(inputs);
            assertTrue(hub.getSolenoidOutput(JawConstants.VALVE_CHANNEL));
            assertTrue(inputs.valveOn);

            valve.setOpen(false);
            assertFalse(hub.getSolenoidOutput(JawConstants.VALVE_CHANNEL));
        }
    }

    @Test
    void theHubTellsUsAboutTheCompressor() {
        try (PneumaticsIORevHub io = new PneumaticsIORevHub()) {
            PneumaticsIOInputs inputs = new PneumaticsIOInputs();
            hub.setCompressorOn(true);
            hub.setPressureSwitch(true);

            io.updateInputs(inputs);

            assertTrue(inputs.compressorOn);
            assertTrue(inputs.tankNotFull);
        }
    }

    @Test
    void oneChannelCannotHaveTwoOwners() {
        try (JawIOSolenoid first = new JawIOSolenoid()) {
            assertThrows(AllocationException.class, JawIOSolenoid::new);
        }
        // The first one is closed now, so the channel is free again.
        new JawIOSolenoid().close();
    }
}
```

`assertThrows` with `JawIOSolenoid::new` says "making another one must fail." After the braces, the first one is closed, and then it works. WPILib's pretend hub has no pressure sensor, so `tankPsi` is `NaN` here. You cannot test that number on a laptop.

### One more routine

At the end of the tests in `AutoRoutinesTest.java`:

```java
    @Test
    void withoutAirItKeepsItsPiece() {
        RobotContainer robotContainer = loadedRobot();
        robotContainer.getPretendAir().openVent();
        Command routine = robotContainer.getAutoRoutines().firstPieceThen(Side.LEFT);

        play(routine, PracticeGame.AUTO_SECONDS);

        assertEquals(0, robotContainer.getPretendGame().getScore());
        assertEquals(State.HOLDING, robotContainer.getIntake().getState());
        assertTrue(robotContainer.getSuperstructure().isAt(Goal.STOW));
    }
```

This time, somebody left the vent open, so the compressor pumps and pumps, and nothing stays in. No points. But the piece is still in the robot, the elevator is down, and the drivers can start. That is what we decided in Section 37.4, with a pencil.

**111 tests, all green.** Commit: `Ch37: Tests for the air, the jaw, and the real hub`.

### Make them fail

Break each of these, see which test notices, and put it back:

1. In `Jaw`, delete the line `io.setOpen(false);` in `periodic()`.
2. In `needsOpenJaw()`, forget `TAKING_IN`.
3. In `isBelievable()`, use the other version, `!(psi <= LOWEST_BELIEVABLE_PSI || psi >= HIGHEST_BELIEVABLE_PSI)`.
4. In `PretendAir`, set `SWITCH_ON_PSI` to 114.
5. In `JawIOSolenoid`, write `valve.set(!open);`.
6. In `JawIOSolenoid`, delete the line `valve.close();`.
7. In `JawConstants`, set `MOVE_SECONDS` to 1.0.
8. In `JawConstants`, set `VALVE_CHANNEL` to 3.

Numbers 1, 4, and 5 turn one test red each. Number 5 deserves a second look: the simulator scores two pieces and looks perfect, because it never uses that class. Without `RevHubTest`, you would find that bug on the robot, with 60 psi behind it. Numbers 3 and 6 turn two red. Number 6 is the test after the guilty one, which finds its channel taken. Number 2 turns three red. Number 7 turns four red, because a jaw that slow opens only after `Score` has already given up.

Number 8 turns **none** red. No test can know which terminal the builders have used. That is what the fact sheet is for.

Push, and open a pull request from `pneumatics` into `main`. The reviewer checks: the failure table from Section 37.4 is on the fact sheet; the channel and the hub's ID in the code match it; nothing in the code turns the compressor's pressure switch off; nothing moves just because the robot is enabled; and GitHub is green.

---

## 37.10 On the Real Robot

This section has not been tried on a real robot. The code has run in our simulator and on WPILib's pretend hub, and nowhere else. The steps come from the documentation, from the rules, and from the order in which things can hurt you. Where your robot disagrees with the book, believe the robot. A mentor who knows pneumatics should be there for all of it.

> **Rules for a robot with air**
>
> 1. **Vent before you touch.** Disable, switch off at the main breaker, open the vent, and look at **both** gauges until they read zero. Only then do hands go in. This also holds for "just this one tube."
> 2. **Safety glasses**, everybody within reach, always. A tube that comes off whips around, and air blows chips into eyes.
> 3. **Disabling moves this robot.** The jaw closes when the power goes. The space bar is still the right reaction to every problem, so the jaw has to be free **before** you enable.
> 4. **Never put a hand, a finger, or a face near an air leak** or the end of a tube. Find leaks with soapy water.
> 5. Everybody knows where the vent is, and one person stands next to it whenever there is air in the robot.
> 6. All the rules of Section 35.13 still hold. The arm and the elevator have not become any nicer.

### Step 1: Facts, with everything off

Robot off, vent open, no air. Follow every tube with a finger, and compare the robot with the drawing in Section 37.2. Is every part there? Is the relief valve right at the compressor? Can you reach the vent without reaching **through** the robot? Fill in the air table on the fact sheet.

Then look at the label on the valve: 12 volts, or 24? The hub has a small switch for this. It must match, and all valves on one hub must be the same. Set it **before** the robot gets power.

Connect the REV Hardware Client, check the hub's CAN ID, and update its firmware.

### Step 2: Electricity, but no air

Leave the vent **open**. Deploy. Robot on blocks, and everybody away from the jaw. Choose **Test**. "Enabling!"

The compressor starts, loudly. Because the vent is open, the gauges hardly move. Hold the operator's **X**. You should hear a **click** from the valve, and the light of channel 0 on the hub turns green. Let go: another click, and the light goes off. Hold X again, and disable. The light must go off by itself.

No click? Look at the light. Light on, and no click: the valve's cable, or the wrong voltage. No light: the channel, the CAN ID, or the CAN cable.

### Step 3: The first air

Disable. Close the vent. One person has a hand on the vent, one has a finger on the space bar, and one reads the gauges aloud. Enable in Test mode, and do **not** press X.

| What to watch | What should happen | If not |
|---|---|---|
| The gauge on the tank | Climbs slowly | Listen for a loud hiss. Disable, vent, and look for a loose tube |
| `Pneumatics` > `TankPsi` | Agrees with the gauge, within a few psi | The sensor, or its plug. The gauge is right |
| The gauge behind the regulator | Stops at 60 or below | Turn the regulator down |
| The compressor | Stops **by itself**, at 120 psi or below | **Above 120: disable at once, and vent.** The switch is not wired correctly. Do not enable again until you have found out why |

The relief valve is not your pressure switch. If you hear it opening, something else has already failed.

Write down where the compressor stops. Then, with everybody clear of the jaw, use a little air with X, until it starts again, and write that down as well.

### Step 4: The first stroke

Nobody near the jaw. "Opening!" Hold **X**. The jaw opens, and stays. Let go, and it closes. If it does the opposite, two tubes are swapped, or the valve uses its other port. Vent, and let the builders fix it. Do not fix it in the code. (The next question on the list would be "and what does it do when it is disabled?", and the answer would be wrong.)

Now the failure table from Section 37.4. Each of these on purpose:

| Do this | You wrote on paper | What does it really do? |
|---|---|---|
| Hold X, and disable | Closes | |
| Let go of X, and enable again | Stays closed | |
| Hold X, and open the vent | Closes when the pressure is gone | |

Does it slam? There are small screws for the speed, called **flow controls**. That is the builders' job, not yours. But if they slow it down, your `MOVE_SECONDS` changes. Film the jaw in slow motion, and count the frames from closed to open.

### Step 5: Does it hold?

Fill the tank, **disable**, and leave everything alone for 30 minutes. FIRST's pneumatics manual says that a good system loses less than about 10 psi in that time. Write down the pressure before and after. If you lose much more, disable, cover the electronics, and brush soapy water onto the fittings. Bubbles show the leak.

Look at the log of a practice match as well. Work out how many times the jaw opened, and how much pressure that should have cost. If much more is gone, and the compressor runs all the time, you have a leak that nobody can hear.

### Step 6: With a game piece

Now the intake. Teleop, one piece on the floor, the operator's **right bumper**. The jaw opens while the arm goes down, and closes as soon as the piece is in. Then the **left bumper**, to let go. If the jaw closes on a piece that is only half inside, your beam break sees it too early. Move the sensor.

Then repeat Section 36.9, from Step 3. The routines have not changed, but the robot has.

### When something looks wrong

| What you see | What it usually means |
|---|---|
| The hub's status light blinks magenta | It does not hear the roboRIO. The CAN cable, or no program is running |
| The status light blinks orange and magenta | A valve draws too much current. The voltage switch, or a short circuit |
| The status light blinks orange and green | The compressor draws too much current |
| The compressor never starts | The robot is not enabled, or the pressure switch is not plugged in. No connection looks like "full" |
| The compressor never stops, and the pressure stays low | A leak, or the vent is open |
| The valve clicks, and nothing moves | No working pressure (regulator closed), or a tube in the wrong port |
| It moves one way, and very slowly | A flow control that is screwed shut, or a tube with a kink |
| It works in the pit, and not in the last minute of a match | It uses more air than the compressor can make. Section 37.3 |

### Before every match, and after

Add three lines to the list on your cart:

- **Before:** tank full, looked at the **gauge**, not at the laptop. Vent closed. No yellow line on the dashboard.
- **After:** disable, vent, both gauges at zero, main breaker off. Only then does anybody lift the robot.
- **In the pit:** glasses, and a loud "Air!" before anybody fills the tank.

---

## 37.11 What You Built

- **A drawing** of the way of the air, with six parts that protect people and do not need your code.
- **A force and an appetite**, worked out before the cylinder was bought.
- **A failure table**: disabled, no air, and the moment of enabling.
- **A subsystem that watches**, and that knows the difference between "empty" and "I do not know."
- **A jaw that follows the intake**, and routines that never noticed.
- **Pretend air** that can run out, so that you could lose a match on the screen first.
- **Eleven new tests**, three of them with the class that will run on the real robot. 111 in all.

> **What comes next**
>
> The Competition Bot now has a drivetrain, a camera, an elevator, an arm, rollers, and air, and every one of them writes into the log, fifty times a second. After a match, that is a treasure, if somebody knows how to dig.

---

## Chapter Summary

> **What you learned in Chapter 37**
>
> * A cylinder has **two places to be**. It is fast and strong, it holds without heat, and nothing tells you where it is.
> * Air goes from the **compressor** into the **tank** (at most 120 psi), through the **regulator** (at most 60), and through a **valve** into the cylinder. Safety is the job of a switch, a relief valve, and a vent, not of your code.
> * **Force** is pressure times the area of the piston. **Air** per stroke is the cylinder's volume, and you count it with the room's 14.7 psi. In our tank, one stroke costs 3.7 psi.
> * A **single solenoid** goes home without power. A **double solenoid** stays. Choose by asking what should happen when the robot is disabled, and when the air is gone.
> * Make sure that nothing moves just because the robot was **enabled**.
> * A robot that starts a match with an empty tank plays its autonomous without air.
> * A subsystem that no routine mentions keeps running its **default command**, even in autonomous.
> * New Java: **`NaN`**, which is not equal to anything, and makes every comparison false. **`AutoCloseable`** and **try-with-resources**, which give a thing back whatever happens.
> * **Vent before you touch.**

---

## Exercises

### Practice

**1. A bigger cylinder.** The builders want a cylinder with a bore of 1.5 inches and a stroke of 6 inches, on the same tank (0.6 liters) at 60 psi. One cubic inch is 0.0164 liters. The first row is done.

| Question | Answer |
|---|---|
| Area of the piston | π × 0.75² = 1.77 square inches |
| Force at 60 psi | |
| Volume, in cubic inches and in liters | |
| Pressure that one stroke costs | |
| Strokes from 115 down to 60 psi, without a compressor | |
| Would you build it? What would you ask the builders? | |

**2. Which valve?** For each one, say single or double, what it should do without power, and what the air should do:

1. A plate that holds a tall stack of pieces while the robot drives
2. A gate that lets balls roll into a shooter, one after another
3. A hook that comes out once, at the end of the match, and has to stay out
4. A brake on an arm that is heavy enough to hurt somebody
5. A flap that must be inside the frame at the start of the match, and out afterward

**3. What happens?** In each case, say what the jaw does, what the dashboard shows, and how many points "First, Left, Right" gets. Do not run it until you have an answer.

1. The hub's CAN cable comes off before the match.
2. Only the pressure sensor's plug comes off.
3. The regulator is turned down to 20 psi. The tank is full.
4. The operator holds B in teleop while the robot carries a piece. (No points here. What about the piece?)

**4. The other valve.** Write a `HookIO` with one method, `setOut(boolean out)`, and a class `HookIODoubleSolenoid` that uses a `DoubleSolenoid` on channels 1 and 2 of the hub. Test it with `REVPHSim` and try-with-resources: before anybody has asked for anything, after `setOut(true)`, and after `setOut(false)`, which channels are on? Is there ever a moment with both on?

**5. Is it tight?** Write and test two small methods in a class of your own:

1. `psiPerMinute(double startPsi, double endPsi, double minutes)`, which returns how fast the pressure falls. If no time has passed, nobody knows. Return what fits.
2. `isTight(double psiPerMinute)`, which says whether that is within the pneumatics manual's 10 psi in 30 minutes. If we do not know, it must **not** say yes.

**6. A quiet minute.** The compressor pulls the battery down a little, and during SysId, that is noise in your data. Design a way to pause it: which class gets a new method, what would a command for it look like, and what must happen if somebody forgets to turn it back on? `Compressor` has the methods `disable()` and `enableDigital()`. Writing it is optional.

### Build (Competition Bot)

Open a jaw with air.

1. Draw the way of the air for your robot, or for ours (Section 37.2), and work out force and air per stroke (Section 37.3).
2. Fill in the failure table for the jaw (Section 37.4), and put it on the fact sheet, `docs/robot.md`.
3. On branch `pneumatics`: the subsystem that watches the tank (Section 37.5).
4. The jaw that follows the intake (Section 37.6).
5. Pretend air, and the wiring in `RobotContainer` (Section 37.7). Still **100 tests**.
6. Watch a routine with a full tank, and then with an empty one (Section 37.8).
7. Eleven tests, **111 in all** (Section 37.9).
8. Open the pull request, have it reviewed against Section 37.9's checklist, wait for green, and merge.
9. On the robot, if yours has air: Section 37.10, Steps 1 to 6, in that order.

When you can say, for every moment of a match, what the jaw does if the power or the air goes away, you are done.

> **Checkpoint**
>
> Stuck, or did the build stop working and you cannot find why? Ask your mentor for the **Chapter 37 checkpoint**: a known-good copy of the project at the end of this chapter. Do not copy it over your work. Compare it with yours, file by file (in VS Code, right-click a file and choose **Select for Compare**, then right-click yours and choose **Compare with Selected**), find the difference, and fix your own code. Then commit as usual. The jaw, the hub's channels, and the numbers in the checkpoint are examples.

### Reflect

Answer in 2 to 3 sentences each, and add your answers to `reflections.md`:

1. The compressor's on and off is decided by the hub and a switch, not by your code. Why is that a good thing? Name one more thing on the robot that you would never want to depend on code alone.
2. `Elevator` can say "I am at 0.95 meters." `Jaw` can only say "I should be open by now." What could go wrong in a routine that treats the two the same?
3. Why does `tankPsi` start as `NaN`, and not as 0.0? Look at the inputs of your other subsystems. Is there a 0.0 that should be a `NaN`?
4. The jaw follows the intake with a default command. When would it be better if the routines commanded it themselves?
5. Our jaw closes when the robot is disabled. A teammate wants to turn it around, so that disabling always opens it. What do you win, and what do you lose?
6. With an empty tank, the robot lost a point, and there was no error in the console. Where was the information, and who should have seen it?

If any answer feels shaky, re-read Sections 37.4, 37.5, and 37.8.

### Git

On the `pneumatics` branch, one commit per idea:

```bash
git add .
git commit -m "Ch37: Watch the tank"
git add .
git commit -m "Ch37: A jaw that follows the intake"
git add .
git commit -m "Ch37: Pretend air, and a jaw in the way"
git add .
git commit -m "Ch37: Tests for the air, the jaw, and the real hub"
git push -u origin pneumatics
```

Somewhere in the middle of this chapter, somebody will say: "We need the robot **now**, with the code that works." Your files are half finished, they do not compile, and you do not want to commit them. Try this, right in the middle of an edit:

```bash
git stash push -u -m "Half a jaw"
git status
git checkout main
```

`git stash` puts all your uncommitted changes into a drawer, and your files look like the last commit again. The `-u` takes new files along, too. Without it, your new classes stay behind, and can break the build on `main`. Deploy, let the others drive, and then go back:

```bash
git checkout pneumatics
git stash list
git stash pop
```

`pop` takes the changes out of the drawer, and the drawer is empty again. The drawer is only on **your** laptop, and is not pushed. So use it for an hour, not for a week. For anything longer, make a commit on your branch.

### Collab: The Failure Meeting

One programmer and one builder. (Two programmers work, too, if one of them plays the builder and has to defend the hardware.)

1. Pick a mechanism that does not exist yet: a hook for the end of the match, a gate, or a real idea from your team.
2. **Alone**, both fill in the table from Section 37.4: disabled, no air, and the first moment after enabling. For each, write what it does, and who could get hurt. Do not talk.
3. Compare. Every row where you disagree is a bug that you have just found, before there was any metal or any code.
4. Agree on the valve, the cylinder, and the channel. The builder changes `docs/robot.md` on one branch, and the programmer changes the constants on another. Two pull requests, and each of you reviews the **other** one's.
5. Which one should be merged first? Write your rule into `CONTRIBUTING.md`: how does the channel list on the fact sheet stay the same as the code?

### Explore

- **Hybrid.** The hub can use the switch and the sensor together: `enableHybrid(minPressure, maxPressure)`. Read its documentation. What does it do if the sensor's plug comes off? What does `enableAnalog` do in the same case? Which one would you want?
- **A match of air.** Make a list of every time that every cylinder on a robot moves in a match. Use Section 37.3 and your compressor's data sheet to draw the tank's pressure over 150 seconds. The FIRST Pneumatics Manual names a calculator that does it for you. Compare.
- **Lift with air.** Find a robot from an older season that jumps, climbs, or throws with cylinders. How many tanks does it have? Why would its team not use motors?
- **Read the rules like an inspector.** Take your season's inspection checklist, and go through the pneumatics part on your own robot, or on a friendly team's. Which lines would you have failed?
- **What is missing?** WPILib's simulator has physics for motors, elevators, and arms, but none for a cylinder. Compare our `JawIOSim` with `DCMotorSim`. What does ours leave out? When would that matter?

---

> **Additional Resources**
>
> The book uses WPILib 2026, so these links go to the 2026 pages where there are several versions. In the pages for later seasons, some names are different.
>
> * **WPILib: Operating Pneumatic Cylinders**: [docs.wpilib.org](https://docs.wpilib.org/en/2026/docs/software/hardware-apis/pneumatics/solenoids.html) `Solenoid` and `DoubleSolenoid`, with examples
> * **WPILib: Generating and Storing Pressure**: [docs.wpilib.org](https://docs.wpilib.org/en/2026/docs/software/hardware-apis/pneumatics/pressure.html) the `Compressor` class, and the ways to control it
> * **WPILib: Wiring Pneumatics, REV Pneumatic Hub**: [docs.wpilib.org](https://docs.wpilib.org/en/2026/docs/hardware/hardware-basics/wiring-pneumatics-ph.html) which cable goes where, and the voltage switch
> * **REV: Pneumatic Hub**: [docs.revrobotics.com](https://docs.revrobotics.com/ion-control/ph/overview) specifications, and what every blinking light means
> * **FIRST Pneumatics Manual**: [firstinspires.org](https://www.firstinspires.org/hubfs/web/program/frc/resources/pneumatics-manual.pdf) every part explained with pictures, and how to look for leaks (the version from January 2023)
> * **FIRST Safety Manual**: [firstinspires.org](https://info.firstinspires.org/hubfs/web/program/all/safety-manual.pdf) venting, safety glasses, and stored energy (the version from September 2026)
> * **2026 Game Manual**: [firstinspires.org](https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf) Section 8.8 has the rules for air. Use your own season's manual
> * **Oracle: The try-with-resources Statement**: [docs.oracle.com](https://docs.oracle.com/javase/tutorial/essential/exceptions/tryResourceClose.html) the official explanation, with several resources at once

---

*Next up, Chapter 38: AdvantageKit on the Competition Robot. A match lasts less than three minutes. The log of it can keep you busy, and winning, for a week.*

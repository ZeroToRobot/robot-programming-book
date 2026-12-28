# Chapter 30: Swerve Teleop and Field-Oriented Drive

In Chapter 29, the Mini Swerve did its math on blocks. You held X, and four wheels pointed forward. You held Y, and they swung left. You held B, and they made a pinwheel, exactly the way your hand math said they would. Every number in the code was checked against the real robot: the gear ratios, the CANcoder offsets, the direction of every motor.

But nobody has **driven** it yet. This is the chapter where that happens, and it turns out that driving a swerve robot raises a question the Explorer never had to answer: when the driver pushes the stick forward, **whose** forward do they mean?

On the Explorer, there was only one answer. "Forward" was wherever the robot's front pointed, and a good driver learned to think from inside the robot. A swerve robot can move in any direction while it faces any other direction, and that freedom is wasted if the driver has to work out, every half second, which way the robot is facing. So almost every swerve team in FRC drives **field-oriented**: push the stick away from you, and the robot moves away from you, whichever way its front happens to point. To do that, the code needs to know which way the robot faces on the field, every 20 milliseconds. That is the job of the **Pigeon 2**, the gyro that has been sitting on the CAN bus since Chapter 28 with nobody reading it.

By the end of this chapter, your team will have:

- the **Pigeon 2** behind its own IO layer, with a heading the driver can reset, and a backup heading worked out from the wheels if the Pigeon ever goes quiet,
- the math, by hand first, for turning a **field** speed into a **robot** speed, and WPILib's one-line version of it,
- a `DriveWithSticks` default command: a circular deadband, a gentle input curve, learner speed limits, a slow mode, and a robot-oriented button for when the driver needs it,
- driver controls that **flip for the red alliance**, because the field's origin stays in the blue corner no matter which side you are on,
- `ChassisSpeeds.discretize`, the one line that stops a swerve robot from drifting sideways while it drives and spins,
- the Mini Swerve **off its blocks**, driving on the floor, over Wi-Fi,
- and thirty-one tests, green on every push.

On the Java side, you will meet `Optional`: Java's way of saying "there might be an answer here, and there might not." WPILib uses it to tell you which alliance you are on, because at the moment your robot boots, nobody knows yet.

This chapter has one big safety difference from the last two: the robot moves across the floor, with people nearby. Section 30.9 has the rules. Nobody enables the robot on the floor before the whole team has read them.

> **How to split this chapter**
>
> Three meetings, the same shape as Chapter 29's.
>
> | Meeting | Sections | Where | Ends with |
> |---|---|---|---|
> | 1 | 30.1 to 30.5 | Anywhere: hand math and `Optional`, no robot | Your worked examples in `reflections.md` |
> | 2 | 30.6 to 30.8, and 30.10 | Laptop, in the simulator | Field-oriented driving in the simulator, and the tests, committed |
> | 3 | 30.9 | The robot, on blocks, then on the floor | The Pigeon check, the first drive, and the driving notes on the fact sheet |

---

## 30.1 Whose Forward? Robot-Oriented and Field-Oriented Driving

Here is an experiment you can run in your head, and then for real in the simulator in Section 30.8.

Give a driver the Mini Swerve with the simplest possible controls: the left stick goes straight into Chapter 29's `runVelocity`. Push the stick up, and the robot gets `vx`, forward. Push it left, and the robot gets `vy`, left. Push the right stick, and it spins. This is called **robot-oriented** driving (some teams say **robot-relative** or **robot-centric**): every stick direction means a direction **on the robot**.

The driver stands behind the field wall. The robot sits in front of them, facing away. They push the stick up, and the robot drives away from them. So far, perfect. Now they spin the robot half a turn, so it faces them, and push the stick up again. The robot drives **toward** them. Its front is facing them, and "up" means "the robot's forward." Every stick direction is now backward from what the driver sees. Spin it a quarter turn instead, and "up" slides the robot sideways across the driver's view.

A tank-drive robot like the Explorer has this problem too, but there it hardly matters, because a tank drive always turns before it drives and the driver is used to thinking "steer the car." The whole point of a swerve robot is that it **does not** have to face the way it moves. A good swerve driver spins the robot to face a target while driving past it. With robot-oriented controls, that means doing rotation math in their head, under pressure, while the robot spins. Nobody can do that well.

**Field-oriented** driving (also **field-relative** or **field-centric**) fixes it. The sticks mean directions **on the field**, as the driver sees them: push the stick away from you, and the robot moves away from you. Push it left, and the robot moves to your left. Where the robot's front points does not matter, because the code works it out. The right stick still spins the robot, and spinning means the same thing either way.

| The driver pushes the left stick... | Robot-oriented: the robot moves... | Field-oriented: the robot moves... |
|---|---|---|
| Up, robot facing away | Away from the driver | Away from the driver |
| Up, robot facing the driver | **Toward** the driver | Away from the driver |
| Up, robot facing the driver's left | To the driver's **left** | Away from the driver |
| Left, robot facing the driver | To the driver's **right** | To the driver's left |

Look at the right-hand column: it never changes. That is the promise field-oriented driving makes, and the reason nearly every swerve robot in FRC drives this way.

> **So why keep robot-oriented at all?**
>
> Two reasons, and both show up in real matches. First, the field-oriented controls are only as good as the robot's idea of which way it faces. If that idea is wrong (the heading was reset while the robot faced the wrong way, or the gyro failed), field-oriented controls are wrong in a way that is very hard for a driver to fix on the fly. A robot-oriented button gives them something that always works. Second, some moves are easier from the robot's point of view: lining up the front of the robot with a game piece in front of it, for example, while watching the robot's camera feed. Section 30.6 gives the driver a button for it.

### Three frames on one field

Field-oriented driving connects three ways of saying "which way":

1. **The driver's frame**: "away from me" and "to my left." This is what the sticks mean.
2. **The field frame**: Chapter 14's frame, the one every pose lives in. It is fixed to the floor, and it does not move when the robot moves.
3. **The robot frame**: Chapter 29's frame, "x out the front, y out the left side." This is what `runVelocity` and the kinematics speak.

On the Explorer's desk, the first two were the same thing: the start line was the field's origin, and you stood behind it. On a real FRC field, they are **not** always the same, and the difference is the alliance you are on. That is the next section. The step from the field frame to the robot frame needs the robot's **heading**: which way it faces on the field. That is Sections 30.3 and 30.4.

---

## 30.2 The FRC Field Frame, for Real

Chapter 14 promised you the full field frame "in Chapter 30." Here it is.

An FRC field is a long rectangle with an **alliance wall** at each end, blue at one end and red at the other. The drivers for each alliance stand behind their own wall and look down the field toward the other one. The field frame WPILib's documentation describes first, and the one this book uses, puts the **origin at the blue alliance wall**, in the corner on the blue drivers' right:

- **+x** points along the field, **away from the blue alliance wall**, toward the red one.
- **+y** points across the field, to the **left** of a blue driver looking down the field.
- **Headings** are measured from +x, **counterclockwise positive**, seen from above, the same rule as everywhere since Chapter 13. A robot with heading 0 faces the red wall. Heading 90 degrees faces the blue drivers' left.

The important word is **always**. The origin stays in the blue corner for both alliances, every match. AprilTag positions (Chapter 34), PathPlanner paths (Chapter 32), and AdvantageScope's field views all use this frame, so a pose like (2.0, 4.0) means the same spot on the carpet to every program and every tool, whichever alliance you are on. That is a huge help, and it has one cost: for a robot on the **red** alliance, the field frame is backward from the drivers' point of view.

Picture a red driver behind the red wall, looking down the field toward blue. "Away from me" is toward the blue wall: the field's **-x**. "To my left" is the field's **-y**. Everything the red driver means by a stick direction is the opposite of the field's direction:

| The driver pushes... | On the blue alliance, that is field... | On the red alliance, that is field... |
|---|---|---|
| Away | +x | **-x** |
| Left | +y | **-y** |
| Away and left | +x, +y | **-x, -y** |
| Right stick, spin counterclockwise | counterclockwise | counterclockwise |

Spinning does not flip. Counterclockwise seen from above is counterclockwise for everyone, because everyone is looking down on the same floor. Only the two straight-line directions turn around, and they turn around together: it is a half-turn of the driver's frame. So turning driver speeds into field speeds is one rule: **on red, negate `vx` and `vy`**.

> **The other way teams do it**
>
> WPILib's documentation describes two ways to set up the field frame. This book uses the first, **always blue origin**, and flips the driver's controls on red. The second puts the origin at **your own** alliance wall, so +x always points away from you and the driver's controls never flip. That sounds simpler, and for driving alone it is. But every pose on a red robot then means a different spot on the carpet than the same pose on a blue robot, so AprilTag positions, paths, and the field picture in AdvantageScope all have to be converted. The blue-origin way pays its price once, in the driving command, and every later chapter gets to use one field for everybody. You will see code online that does it each way. Read the field frame first, then the code.

### When do you know your alliance?

Not when the robot boots. The robot program starts long before a match, and it learns which alliance it is on from the Driver Station, which learns it from the **FMS** (the Field Management System) at an event, or from the **Team Station** box on the Driver Station's Operation tab at home. Until the Driver Station connects, the robot program simply does not know. Even after it knows, the answer can change: at an event, a robot sits on the field connected to the FMS, and the FMS sets the station for that match. WPILib's documentation says it plainly: your alliance can change, so check it every loop.

So WPILib's answer to "which alliance are we?" has three possibilities: red, blue, or **not known yet**. How Java represents that third answer is Section 30.5. What your code should do about it is Section 30.6.

---

## 30.3 Turning Field Speeds into Robot Speeds, by Hand

The driving command will have a speed in the **field** frame, like "0.5 meters per second along +x." The kinematics from Chapter 29 needs a speed in the **robot** frame. The step between them needs one more number: the robot's heading, which way it faces on the field. Call it θ (theta).

Like Chapter 29, we do this by hand first.

### The idea: turn the arrow backward

Draw the field velocity as an arrow on the floor. The robot is turned θ counterclockwise from the field's +x. From the robot's point of view, the whole world, including that arrow, looks turned the other way: θ **clockwise**. So to get the robot-frame velocity, take the field arrow and rotate it by **minus θ**.

Rotating an arrow is Chapter 14's `Math.cos` and `Math.sin`. For a field velocity (`vxField`, `vyField`) and a heading θ:

```
vxRobot =  vxField * cos(θ) + vyField * sin(θ)
vyRobot = -vxField * sin(θ) + vyField * cos(θ)
omega   =  omega
```

Spin stays the same, again because spin does not depend on which way you face.

### Four worked examples

Each example asks for **0.5 meters per second, away from a blue driver**: field `vx = 0.5`, `vy = 0`.

**Example 1: the robot faces away from the driver, θ = 0.** `cos(0) = 1`, `sin(0) = 0`, so `vxRobot = 0.5`, `vyRobot = 0`. The robot drives forward. Field and robot agree, because the robot is facing down the field's +x. This is the one case where robot-oriented and field-oriented driving are the same.

**Example 2: the robot faces the driver's left, θ = 90 degrees.** `cos(90°) = 0`, `sin(90°) = 1`, so `vxRobot = 0`, `vyRobot = -0.5`. Negative y is the robot's **right**. Picture it: the robot's front points to the driver's left, so its right side points down the field, away from the driver. Sliding to its right is exactly "away from the driver." The wheels all point to the robot's right and roll.

**Example 3: the robot faces the driver, θ = 180 degrees.** `cos(180°) = -1`, `sin(180°) = 0`, so `vxRobot = -0.5`, `vyRobot = 0`. The robot drives **backward**, which carries it away from the driver. This is the case that broke robot-oriented driving in Section 30.1, fixed by one minus sign that the math put there for you.

**Example 4: θ = 30 degrees.** `cos(30°) ≈ 0.866`, `sin(30°) = 0.5`. So `vxRobot ≈ 0.5 × 0.866 = 0.433`, and `vyRobot = -0.5 × 0.5 = -0.25`. Mostly forward, a little to the right. Check the size: `Math.hypot(0.433, -0.25)` is 0.5. Rotating an arrow changes its direction and never its length, so the robot still moves at 0.5 meters per second.

> **Check yourself**
>
> Before you read on, do one more: θ = -90 degrees (the robot faces the driver's **right**), and the driver asks for 0.5 meters per second to **their left** (field `vx = 0`, `vy = 0.5`). Which way does the robot move, in its own frame? Work it out with the formulas, then picture it to check. (Answer at the end of Section 30.4.)

### WPILib's version

You will not type those formulas into the robot code. WPILib has them:

```java
ChassisSpeeds robotSpeeds = ChassisSpeeds.fromFieldRelativeSpeeds(fieldSpeeds, heading);
```

`fieldSpeeds` is a `ChassisSpeeds` in the field frame, `heading` is a `Rotation2d`, and the answer is a **new** `ChassisSpeeds` in the robot frame. Inside, WPILib does exactly what you just did: it makes a `Translation2d` from the field `vx` and `vy`, calls `rotateBy(heading.unaryMinus())` on it (Chapter 14's immutable geometry, rotated by minus θ), and keeps omega. Section 30.10 has a test that checks it against Example 2.

Read its Javadoc and you will find a sentence that looks like it disagrees with Section 30.2: the robot's angle "is considered to be zero when it is facing directly away from your alliance station wall." That sentence is written for teams that use their own wall as the origin. In this book's frame, heading 0 faces away from the **blue** wall, and Section 30.6's red flip is what makes the two agree. Keep the frames straight and the method does not care which you use.

> **The other direction**
>
> WPILib also has `ChassisSpeeds.fromRobotRelativeSpeeds(robotSpeeds, heading)`, which rotates by plus θ: "the robot is moving like this in its own frame; how is it moving across the field?" You will want it in Chapter 31, when the robot keeps track of where it is on the field.

---

## 30.4 The Pigeon 2: Which Way Are We Facing?

The heading θ has to come from somewhere, fifty times a second, accurately enough that the driver never notices it. On the Explorer, it came from the XRP's built-in gyro (Chapter 9). On the Mini Swerve, it comes from the **Pigeon 2**, a small box from CTR Electronics, bolted to the frame and wired into the CAN bus at ID 0 (Section 28.3).

### What a gyro really measures

Inside the Pigeon 2 is a chip that measures **how fast** the robot is turning, in degrees per second, around each of three axes. It does not measure an angle directly. To get the angle, the Pigeon adds up all those little turns, thousands of times a second: turning at 90 degrees per second for one second adds up to 90 degrees. That adding-up is called **integrating**, and it is the same idea as Chapter 14's odometry, which added up little bits of wheel distance to get a position.

Integrating has one weakness, and it is worth understanding now because Chapter 31 is built around it: tiny errors add up too. If the rate sensor reads a hair too high, even while the robot sits still, the angle creeps a little more every second. That creep is called **drift**. The Pigeon 2 fights it with more sensors (an accelerometer and a magnetometer) and careful factory calibration, and it is very good at it. Over a two and a half minute match, its heading stays close enough for a driver. But no gyro is perfect, and over a long practice session you may see the heading slowly wander. The fix is cheap: the driver resets the heading (next section). Chapter 31 combines the gyro with the wheels, and Chapter 34 with cameras, to do better.

The three axes have names you will see in Phoenix's code and in Tuner X:

| Axis | Turning around... | On a robot that stays flat, it means... |
|---|---|---|
| **Yaw** | the vertical axis | which way the robot faces: the **heading** |
| **Pitch** | the left-right axis | the nose tipping up or down |
| **Roll** | the front-back axis | the robot leaning to one side |

Field-oriented driving needs only **yaw**. The Pigeon reports it in degrees, **counterclockwise positive** seen from above, matching WPILib (CTRE's Javadoc for the Pigeon's `getRotation2d()` says the angle "increases as the Pigeon 2 turns counterclockwise when looked at from the top"). Like the steer motor's position in Chapter 29, the yaw is a running count, so it can keep going past 360 degrees as the robot spins (CTRE's API documentation gives its range as -368,640 to about 368,640 degrees: over a thousand turns either way before it wraps). That is no problem: `Rotation2d.fromDegrees(370.0)` points the same way as 10 degrees (Section 29.4).

> **Where the Pigeon is mounted**
>
> The Pigeon's yaw is only the robot's heading if the Pigeon's own vertical axis is the robot's vertical axis. Mount it **flat**, on a stiff part of the frame (not on a flexible plate that can wobble), screwed down so it cannot shift. It does not have to be at the center of the robot, and it does not have to point forward: a flat Pigeon turned any way around measures the same **turning** as the robot, and the heading reset below takes care of where zero is. If it is mounted on its side or at a slant, CTRE's documentation recommends a **mount calibration** in Tuner X once its place is final, which works out how it sits. Either way, Section 30.9 checks the one thing that matters with your own eyes: turn the robot counterclockwise by hand, and the yaw must go **up**.

### The heading reset

The Pigeon starts counting from wherever it is at power-on. Its zero has nothing to do with the field. So the code needs a way to say "the robot is facing **this** way on the field, right now," and the driver needs a button for it.

The book's rule for that button: the driver lines the robot up so it faces straight **away from them**, down the field, and presses **Start**. The code then sets the heading to "away from this driver": 0 degrees on the blue alliance, 180 degrees on the red (Section 30.2). From then on, the heading means the field frame, and field-oriented driving works.

There are two ways to "set" a heading. One is to tell the Pigeon itself: Phoenix has a `setYaw(...)` method that changes the Pigeon's count over CAN. The other keeps the Pigeon's count exactly as it is, and remembers a correction in the code:

```
heading = raw yaw from the Pigeon + offset
```

To make the heading read 0 right now, set `offset = 0 - raw yaw`. If the Pigeon says 37 degrees, the offset becomes -37, and the heading reads 37 + (-37) = 0. Turn the robot 10 degrees counterclockwise, the Pigeon says 47, and the heading reads 47 + (-37) = 10. Exactly right.

This book uses the second way, as AdvantageKit's templates do, for three reasons. It is instant: no CAN message, no waiting for the Pigeon to answer, no `StatusCode` to check. It works in **replay**: the Pigeon's raw yaw is an input, logged by AdvantageKit, and the offset is worked out by your code from it, so replaying a log reproduces the same heading (Chapter 25's rule: hardware is read through inputs, and everything else is code). And it is the shape Chapter 31 needs: there, the "offset" becomes part of a pose estimator that resets the robot's whole pose, not just its heading, in exactly this way.

### When the Pigeon goes quiet

What if the Pigeon stops answering in the middle of a match? A loose CAN wire, a connector knocked by a hit. The `connected` input goes false (with Chapter 28's half-second debounce), and the yaw stops changing. Field-oriented driving would quietly go wrong: as the robot turns, the code still thinks it faces the old way, and the sticks drift further from what the driver means.

But the robot has another way to know how fast it is turning: its wheels. Chapter 29's **forward kinematics** turns four module states into a `ChassisSpeeds`, and its `omega` is the robot's turn rate, measured by the wheels. Add up `omega × 0.02` every loop, and you have a heading from the wheels. It is worse than the Pigeon's (wheels slip, especially when the robot gets hit), but it is much better than a frozen heading. So `Drive` will do this:

1. If the Pigeon is connected, the raw heading is its yaw.
2. If not, the raw heading is the last raw heading, plus however far the wheels say the robot turned this loop.
3. Either way, an alert tells the driver what is happening.

The heading offset does not change when the Pigeon drops out or comes back, because the raw heading carries on smoothly from where it was. If the Pigeon only lost its CAN connection, its count kept going the whole time, and the heading is right again the moment it comes back. If it lost **power**, it starts counting again from wherever it starts, and the driver should line up and press Start again.

That backup has a second, quieter job: the **simulator**. There is no pretend Pigeon in this chapter. In SIM mode, the gyro IO is an empty one that never connects, so the simulated robot's heading comes from its simulated wheels, by step 2, every loop. You get a working field-oriented simulator for free, with nothing new to write, and one honest warning on the dashboard saying the heading is coming from the wheels.

> **A robotics idea, sprinkled: dead reckoning**
>
> Working out where you are by adding up how far and which way you have moved, with nothing outside to check against, is called **dead reckoning**. Sailors did it for centuries with a compass, a clock, and a log line. The gyro does it for the heading. The wheels do it for the heading here, and for the position in Chapter 31. Every dead-reckoning method drifts, because every small error is added in and never taken out. The cure is to sometimes **look** at something fixed in the world: for a ship, the stars or a lighthouse; for an FRC robot, the AprilTags on the field walls, in Chapter 34.

*Answer to the check in Section 30.3:* `vxRobot = 0 × cos(-90°) + 0.5 × sin(-90°) = -0.5`, and `vyRobot = 0`. The robot drives **backward**. Facing the driver's right, its back points to the driver's left.

---

## 30.5 New Java: `Optional`, a Box That Might Be Empty

Back to the question from Section 30.2: which alliance are we on? The Driver Station may not have said yet. How should a method answer "I don't know"?

### The `null` way, and why it bites

You already know one answer. In Chapter 24, `autoChooser.get()` returned `null` before AdvantageKit's first loop, and the code had to check for it: `if (selected == null) ...`. Forget that check, and the robot crashes with a `NullPointerException` (Chapter 10) the first time it happens, which might be the first time the robot boots at a competition.

Here is the trouble with `null`: nothing in the method's signature warns you. A method declared as `Alliance getAlliance()` looks like it always returns an `Alliance`. You only find out it can return `null` by reading the documentation, or by crashing. Since Chapter 10, you have spent real time hunting `NullPointerException`s, and nearly every one came from code that did not expect a "no answer."

### The `Optional` way

WPILib's real method is declared like this:

```java
public static Optional<Alliance> getAlliance()
```

An **`Optional<Alliance>`** is a little box. Either it holds exactly one `Alliance`, or it is **empty**. Never `null`: the box itself is always there. The type in the signature is the warning label. You cannot accidentally treat the box as an `Alliance`; the compiler will not let you:

```java
Alliance alliance = DriverStation.getAlliance();   // ERROR
```

```
error: incompatible types: Optional<Alliance> cannot be converted to Alliance
```

The angle brackets are Chapter 24's generics: `Optional<T>` is a box for any type `T`, and `Optional<Alliance>` is one that can hold an `Alliance`. To get at what is inside, you have to open the box on purpose, and every way of opening it makes you decide what happens if it is empty.

### A toy first

Before the robot version, a small one you can run in a scratch file. Some teams have nicknames, and some do not:

```java
import java.util.Optional;

public class Nicknames {
    static Optional<String> nicknameOf(int teamNumber) {
        if (teamNumber == 3415) {
            return Optional.of("The Explorers");    // a box with a String in it
        }
        return Optional.empty();                     // an empty box
    }

    public static void main(String[] args) {
        Optional<String> ours = nicknameOf(3415);
        Optional<String> theirs = nicknameOf(9999);

        System.out.println(ours.isPresent());              // true
        System.out.println(theirs.isPresent());            // false
        System.out.println(theirs.isEmpty());              // true
        System.out.println(ours.orElse("no nickname"));    // The Explorers
        System.out.println(theirs.orElse("no nickname"));  // no nickname
        System.out.println(ours.map(String::length).orElse(0));    // 13
        System.out.println(theirs.map(String::length).orElse(0));  // 0
        System.out.println(theirs.get());                  // crashes
    }
}
```

Walk through it:

- **`Optional.of(value)`** makes a box with something in it. **`Optional.empty()`** makes an empty one. (`Optional.of(null)` throws a `NullPointerException` right away; `Optional.ofNullable(x)` makes an empty box if `x` is `null`. You will rarely need either in robot code, because WPILib makes the boxes for you.)
- **`isPresent()`** and **`isEmpty()`** ask whether there is something inside, without taking it out.
- **`orElse(fallback)`** is the one you will use most: "give me what is inside, or this fallback if it is empty." It always returns a plain value, never a box.
- **`map(function)`** says "if there is something inside, change it with this function, and put the answer in a new box; if the box is empty, stay empty." `String::length` is a method reference (Chapter 19): a short way to write `s -> s.length()`. So `ours.map(String::length)` is a box holding 13, and `theirs.map(String::length)` is still an empty box. Chaining `orElse` on the end gets a plain number out.
- **`get()`** takes the value out with no fallback. On an empty box, it throws:

```
Exception in thread "main" java.util.NoSuchElementException: No value present
```

That last line is the trap. `get()` on an empty `Optional` is the same crash as using a `null`, with a different name. It exists for code that has **just** checked `isPresent()`, and you will see plenty of team code (including AdvantageKit's template) written that way:

```java
boolean isRed = DriverStation.getAlliance().isPresent()
    && DriverStation.getAlliance().get() == Alliance.Red;
```

That works, because `&&` stops at the first `false` (Chapter 6), so `get()` only runs when there is something to get. But it asks the Driver Station twice, and it relies on you never forgetting the first half. The book's rule:

> **The `Optional` rule**
>
> Never call `get()` on an `Optional`. Open the box with `orElse`, and choose the fallback on purpose. When the empty case deserves more than a fallback (a warning, a log line), check `isEmpty()` and act on it, then still use `orElse` to get the value.

### The alliance, opened carefully

Here is the robot version, the one Section 30.8 puts in the code:

```java
Optional<Alliance> alliance = DriverStation.getAlliance();
boolean red = alliance.orElse(Alliance.Blue) == Alliance.Red;
```

Read it aloud: "Ask once. If we know the alliance, use it; if not, pretend we are blue. Are we red?" `orElse` returns a plain `Alliance`, an enum, so Chapter 22's `==` is the right way to compare it.

Why blue as the fallback? Because on blue, the driver's directions and the field's directions are the same (Section 30.2), so "pretend we are blue" means "flip nothing." It is the choice that does the least. But it is still a guess, and a wrong guess on a red robot means backward controls, so the code also raises an alert whenever the box is empty, and logs the alliance as text with `map`:

```java
String allianceName = alliance.map(Alliance::name).orElse("Unknown");
```

`Alliance::name` is the enum's `name()` method (Chapter 22), so this is `"Red"`, `"Blue"`, or `"Unknown"`, and it never crashes.

> **`Optional` is for answers**
>
> Java's designers meant `Optional` mainly as a **return type**: a method's honest way of saying "I might not have an answer." You will not see it used for fields, and you should not wrap things in it that can never be missing. Section 30.8 bends that rule once, on purpose: a small helper takes an `Optional<Alliance>` as a **parameter**, so that a test can hand it an empty box and check what happens. That is a good reason. "I wanted to avoid a `null` check inside my own class" usually is not.

> **Comparing boxes**
>
> `Optional`s have `equals`, so `alliance.equals(Optional.of(Alliance.Red))` is a correct way to ask "are we known to be red?" But `alliance == Optional.of(Alliance.Red)` compiles and is **always false**: `==` on objects asks "is this the very same box?" (Chapter 13), and `Optional.of` just made a new one. If you ever see a red robot that refuses to flip, look for this.

---

## 30.6 From Sticks to Speeds

The driver holds an Xbox controller. The code needs three speeds in the driver's frame: away, left, and counterclockwise. Between the two is a short chain of small decisions, and every one of them is something a driver feels.

### Which stick, which sign?

The controls, the same layout almost every swerve team uses:

- **Left stick**: which way to move, and how fast. Push it the way you want the robot to go.
- **Right stick, left and right**: spin. Push it left to spin counterclockwise, right to spin clockwise.

Chapter 8 found that the controller's axes do not match WPILib's directions. WPILib's documentation explains why: controllers report in their own frame, where pushing a stick **up** reads **negative** Y and pushing it **right** reads **positive** X. WPILib's robot frame wants away and left to be positive. So all three need a minus sign:

| The driver wants... | They push... | The controller reads... | So the code uses... |
|---|---|---|---|
| Away from them | Left stick up | `getLeftY()` negative | `-controller.getLeftY()` |
| To their left | Left stick left | `getLeftX()` negative | `-controller.getLeftX()` |
| Spin counterclockwise | Right stick left | `getRightX()` negative | `-controller.getRightX()` |

Notice what moved: on the Explorer, the left stick's Y was forward and the **right** stick's X was turning. Here the left stick gets **both** of its axes, because a swerve robot has two straight-line directions to fill.

### A round deadband

Chapter 8's deadband ignored small stick readings near the center, so a stick that does not quite return to zero does not creep the robot. On the Explorer, each axis got its own `MathUtil.applyDeadband`. Do that to both axes of the left stick here, and something odd happens: the dead zone is a **square**, and inside it, the stick works in some directions but not others. Push the stick gently straight up (`0.12`, `0.0`) and the robot moves; push it the same gentle amount diagonally (`0.085`, `0.085`) and neither axis gets past `0.1`, so nothing happens. A driver feels that as "it sticks on the diagonals."

The fix is to treat the left stick as one arrow, not two numbers. Measure its **length** with `Math.hypot` and its **direction** with `Math.atan2` (both from Chapter 29), deadband the length only, and put the arrow back together:

```java
double push = Math.min(Math.hypot(away, left), 1.0);
double direction = Math.atan2(left, away);
push = MathUtil.applyDeadband(push, OperatorConstants.STICK_DEADBAND);
```

Now the dead zone is a **circle**: the same small push does the same thing in every direction. The `Math.min(..., 1.0)` matters too: many controllers read a little more than 1.0 when pushed hard into a corner (both axes near 1), which would let a driver go faster diagonally than straight. Capping the length at 1.0 makes the edge of the stick a circle too.

### An input curve

Chapter 8's `arcadeDrive` **squared** the inputs, for fine control near the center. `runVelocity` does no such thing, so the command does it: square the push, keeping its direction. Half stick (after the deadband, about `0.44`) becomes about `0.20` of top speed; full stick is still full speed. Spin gets the same treatment, but a single number can be negative, and squaring would lose the sign, so it uses Java's `Math.copySign(magnitude, sign)`: "this size, with that number's sign."

```java
double turnPush = MathUtil.applyDeadband(turn, OperatorConstants.STICK_DEADBAND);
turnPush = Math.copySign(turnPush * turnPush, turnPush);
```

`Math.copySign(0.25, -0.5)` is `-0.25`. Squaring the push and then putting the sign back is exactly what `arcadeDrive` did inside, now written where you can see it.

### Top speeds, for learners

A push of 1.0 has to mean some real speed. The most the Mini Swerve can do is about 3.10 meters per second (Section 29.3), and the fastest it could spin is that speed divided by the distance from the center to a wheel, about 0.278 meters, which is over 11 radians per second: almost two full turns every second. A first-time driver at those speeds, in a shop, is how robots end up under tables.

So the command has **learner limits**, as constants:

| Constant | Value | Why |
|---|---|---|
| `TOP_SPEED_METERS_PER_SECOND` | `1.0` | A brisk walk. About a third of what the robot can do |
| `TOP_TURN_RADIANS_PER_SECOND` | `Math.PI` | Half a turn per second |
| `SLOW_MODE_SCALE` | `0.4` | Hold the right bumper for fine control, as on the Explorer |

These are starting points, not measurements. Section 30.9 says when and how to raise them. They should never go above what the robot can do: asking for more than 3.10 meters per second just means `desaturateWheelSpeeds` (Section 29.2) slows everything back down.

### Field-oriented, with a robot-oriented button

Last, the speeds go one of two ways:

- **Field-oriented** (the default): driver speeds become field speeds (on red, negate `vx` and `vy`, Section 30.2), then robot speeds (rotate by minus the heading, Section 30.3), then `runVelocity`.
- **Robot-oriented**, while the driver holds the **left bumper**: driver speeds go straight to `runVelocity`, as robot speeds. "Away" means "the robot's forward." This is the escape hatch from Section 30.1.

That is the whole command, in one picture:

```
left stick, right stick
    |  minus signs (controller frame to driver frame)
    v
circular deadband, square, top speeds, slow mode    <- shapeSticks
    |  driver speeds: away, left, counterclockwise
    v
on red: negate vx and vy                             <- FieldDirections.driverToField
    |  field speeds
    v
rotate by minus the heading                          <- ChassisSpeeds.fromFieldRelativeSpeeds
    |  robot speeds
    v
discretize, kinematics, desaturate, four modules     <- Drive.runVelocity (Section 30.7)
```

> **Why not add 180 degrees to the heading instead?**
>
> AdvantageKit's template handles red in a different way that comes out the same: instead of negating the field speeds, it adds 180 degrees to the heading before calling `fromFieldRelativeSpeeds`. Rotating an arrow by an extra half turn is the same as negating both its parts, so the two ways give exactly the same robot speeds. This book negates the speeds, in their own small method, because "on red, away is -x" is something you can test by itself without a robot or a heading (Section 30.10).

### Zero means "hold the wheels"

When the driver lets go, every speed is zero, and the command keeps calling `runVelocity` with zeros, fifty times a second. Section 29.6's rule takes over: the kinematics keeps each wheel at its last angle when it is asked for zero speed, and the modules hold there. So the wheels stay pointed where they were. If the driver was strafing left and lets go for a moment, the wheels are still pointed left when they push again, and the robot moves at once, with no pause to re-steer. Chapter 29's "The wheels remember" callout promised this.

---

## 30.7 Why a Spinning Robot Drifts: `discretize`

Drive in a straight line while spinning, which is the move swerve robots are famous for, and the robot does not quite go straight. It drifts to one side, toward the direction it is spinning. Chapter 29's last Explore asked you to guess why. Here is the answer.

### What happens inside one loop

The code works in steps of 20 milliseconds. At the start of a loop, it reads the heading, works out "to go straight down the field at 1 meter per second, I need **this** speed in the robot frame," and sends it. Then, for the next 20 milliseconds, the motors hold that robot-frame speed.

But the robot is spinning. During those 20 milliseconds, it turns a little, and the robot-frame speed turns with it. At 3 radians per second, it turns 0.06 radians (about 3.4 degrees) in one loop. A speed that pointed exactly down the field at the start of the loop points 3.4 degrees off by the end of it. Averaged over the loop, the robot moved in a direction about **half** that far off, around 1.7 degrees, toward the way it is spinning. Next loop, the same thing happens again, from the new heading. Every loop errs in the same direction, so the errors never cancel.

1.7 degrees sounds tiny. Across 3 meters of field, it is about 9 centimeters sideways: easily enough to miss a scoring target. And on a real robot it is usually worse, because the motors take a little time to respond to each new command, so each one is applied a little late, after the robot has turned even further.

### The fix

What the code really wants is: "over the next 20 milliseconds, end up **this** far down the field and **this** much turned, as if the two motions were independent." WPILib can work backward from that wish to the robot-frame speed that gets there, using a bit of geometry (it plans the little arc the robot will follow while it turns). That is `ChassisSpeeds.discretize`:

```java
ChassisSpeeds discreteSpeeds = ChassisSpeeds.discretize(speeds, 0.02);
```

For a request of 1.0 meter per second forward while spinning at 3 radians per second, it answers with about 1.000 forward and **-0.030** to the side: a tiny push to the robot's **right**, the opposite way to the drift, just enough to cancel it. With no spin, it changes nothing. With no movement, it changes nothing. It only matters when the robot drives and spins at the same time.

It goes in **one** place, at the top of `Drive.runVelocity`, so every caller gets it: the driving command, Chapter 29's kinematics checks, and every autonomous path from Chapter 32 on. That is where AdvantageKit's template puts it, with the same 0.02.

> **What `discretize` cannot fix**
>
> WPILib's Javadoc for `discretize` is honest about one more thing: if the speeds are slowed down **after** they are discretized (which is what `desaturateWheelSpeeds` does when the driver asks for more than the wheels can give), the direction comes out slightly off again, in a way discretizing did not account for. And the lag in the motors, mentioned above, is not something a 0.02 can know about. Some teams pass a larger time than one loop to make up for their robot's lag, found by experiment. This book keeps 0.02, as AdvantageKit's template does, and in Section 30.9 you will measure how straight the real robot goes. If you want to try bigger numbers, that is Practice 4.

> **A robotics idea, sprinkled: continuous versus discrete**
>
> The physics of a robot is **continuous**: it turns smoothly, every instant. The code is **discrete**: it wakes up, decides, and sleeps for 20 milliseconds. Every controller in this book lives in that gap. Chapter 15's PID controller assumed nothing much changed between loops; Chapter 18's simulator chopped smooth physics into 20 millisecond steps. `discretize` is the first time the code explicitly plans for what happens **between** its own loops. Control engineers have a whole subject for this, called **discrete-time control**, and you will meet its ideas again whenever "it works slowly but wobbles when fast" comes up.

---

## 30.8 Build: The Pigeon, the Heading, and Field-Oriented Driving

Time to write it. Here is everything that changes:

| File | What changes |
|---|---|
| `Constants` | `OperatorConstants.STICK_DEADBAND` |
| `DriveConstants` | The Pigeon's CAN ID and mount pose, and the loop time |
| `PhoenixUtil` (new) | Chapter 29's `applyWithRetries`, moved out of `ModuleIOTalonFX` so the Pigeon can use it too |
| `ModuleIOTalonFX` | Calls `PhoenixUtil.applyWithRetries`; its own copy is deleted |
| `GyroIO`, `GyroIOPigeon2` (new) | The Pigeon 2 behind an IO layer |
| `Drive` | Reads the gyro; the heading, its reset, and its backup from the wheels; `discretize`; `runFieldRelative`; `holdStill` |
| `FieldDirections` (new) | The alliance, and the red flip, in one small utility class |
| `DriveWithSticks` (new) | The teleop driving command |
| `RobotContainer` | Builds the gyro IO, sets the default command, binds Start, and holds still in autonomous |

Work on a new branch:

```bash
git checkout main
git pull
git checkout -b field-oriented
```

### Step 1: Constants

In `Constants.java`, the driver controls get Chapter 21's deadband back:

```java
    /** Driver controls (Chapters 21 and 30). */
    public static final class OperatorConstants {
        private OperatorConstants() {}

        public static final int DRIVER_CONTROLLER_PORT = 0;
        // Stick readings closer to the center than this count as zero (Section 30.6).
        public static final double STICK_DEADBAND = 0.1;
    }
```

In `DriveConstants.java`, add three groups. Put them right after the motor check constants, before the kinematics check (none of them depends on anything below it, so the order only matters for reading):

```java
    // The Pigeon 2 (Section 30.4). Its CAN ID is on the fact sheet (Section 28.3).
    public static final int GYRO_CAN_ID = 0;
    // How the Pigeon sits on the frame. All zero for a Pigeon mounted flat. If yours is on its side or
    // at a slant, run Tuner X's mount calibration and copy the three numbers here, like the CANcoder offsets.
    public static final double GYRO_MOUNT_YAW_DEGREES = 0.0;
    public static final double GYRO_MOUNT_PITCH_DEGREES = 0.0;
    public static final double GYRO_MOUNT_ROLL_DEGREES = 0.0;

    // One loop of robot code (Section 30.7).
    public static final double LOOP_SECONDS = 0.02;
```

The mount pose follows Chapter 28's rule: a setting that lives inside a device is **measured** in Tuner X but **kept** in the code, and applied every boot, so a Pigeon swapped in from the spares box behaves exactly like the one it replaced.

### Step 2: `PhoenixUtil`

Chapter 29's `applyWithRetries` lives inside `ModuleIOTalonFX` as a `private static` method. The Pigeon needs exactly the same thing. Copying it would give you two loops to keep in step forever, so move it to its own small class. Create `PhoenixUtil.java` in `frc.robot.subsystems.drive`:

```java
package frc.robot.subsystems.drive;

import com.ctre.phoenix6.StatusCode;
import edu.wpi.first.wpilibj.DriverStation;
import java.util.function.Supplier;

/** Small helpers for every Phoenix 6 device on the drive (Chapters 28 to 30). */
final class PhoenixUtil {
    private PhoenixUtil() {}

    /**
     * Apply settings to one device, try again if it does not answer, and say so on the
     * Driver Station if it never does (Section 28.6).
     *
     * @param apply the job to try, as a lambda: one call to a configurator's apply
     * @param device the device's name for the error message, like "FrontLeft steer motor (CAN 2)"
     */
    static void applyWithRetries(Supplier<StatusCode> apply, String device) {
        StatusCode result = apply.get();
        int attempts = 1;
        while (!result.isOK() && attempts < DriveConstants.CONFIG_ATTEMPTS) {
            result = apply.get();
            attempts++;
        }
        if (!result.isOK()) {
            DriverStation.reportError(
                device + " did not take its settings after " + attempts + " tries: " + result, false);
        }
    }
}
```

It is Chapter 21's holder pattern: a `final` class with a `private` constructor and only `static` methods, like `MathUtil`. Two words are missing on purpose: the class and its method have no `public`. They are **package-private** (Chapter 20), so every class in `frc.robot.subsystems.drive` can use them and nothing outside can. A helper for Phoenix devices has no business being called from a command.

In `ModuleIOTalonFX`, delete the whole `applyWithRetries` method, its Javadoc, and the now-unused imports of `DriverStation` and `Supplier`. Then change each of its three calls from `applyWithRetries(...)` to `PhoenixUtil.applyWithRetries(...)`. Build. Nothing about the robot changed, and that is the point: this step is a **refactor**, a change to how the code is arranged that leaves what it does alone. Chapter 29's tests should all still pass, which is how you know.

### Step 3: The gyro IO

Create `GyroIO.java`, the same shape as every IO since Chapter 17:

```java
package frc.robot.subsystems.drive;

import org.littletonrobotics.junction.AutoLog;

/** The drive's gyro: which way the robot faces, and how fast it is turning (Chapter 30). */
public interface GyroIO {

    /** What the gyro reports, read once per loop. AdvantageKit logs every field. */
    @AutoLog
    public static class GyroIOInputs {
        public boolean connected = false;
        // The gyro's own count since power-on: counterclockwise positive, and it can go past 360.
        public double yawDegrees = 0.0;
        public double yawVelocityDegreesPerSecond = 0.0;
    }

    /** Read the gyro into {@code inputs}. */
    public default void updateInputs(GyroIOInputs inputs) {}
}
```

There are no output methods. The code never tells the gyro to do anything; the heading reset happens in `Drive` (Section 30.4).

Then `GyroIOPigeon2.java`:

```java
package frc.robot.subsystems.drive;

import com.ctre.phoenix6.BaseStatusSignal;
import com.ctre.phoenix6.StatusCode;
import com.ctre.phoenix6.StatusSignal;
import com.ctre.phoenix6.configs.Pigeon2Configuration;
import com.ctre.phoenix6.hardware.Pigeon2;
import edu.wpi.first.math.filter.Debouncer;
import edu.wpi.first.math.filter.Debouncer.DebounceType;
import edu.wpi.first.units.measure.Angle;
import edu.wpi.first.units.measure.AngularVelocity;

/** The real gyro: a Pigeon 2 on the CAN bus (Chapter 30). */
public class GyroIOPigeon2 implements GyroIO {
    private final Pigeon2 pigeon = new Pigeon2(DriveConstants.GYRO_CAN_ID);

    // The two readings we want. Yaw is in degrees; the turn rate is around the vertical axis of the world.
    private final StatusSignal<Angle> yaw = pigeon.getYaw();
    private final StatusSignal<AngularVelocity> yawVelocity = pigeon.getAngularVelocityZWorld();

    // One late answer is not a lost Pigeon. Half a second of silence is (Section 28.10).
    private final Debouncer connectedDebouncer = new Debouncer(0.5, DebounceType.kFalling);

    public GyroIOPigeon2() {
        // Every setting from the code, every boot (Section 28.6). For now, only how it is mounted.
        Pigeon2Configuration config = new Pigeon2Configuration();
        config.MountPose.MountPoseYaw = DriveConstants.GYRO_MOUNT_YAW_DEGREES;
        config.MountPose.MountPosePitch = DriveConstants.GYRO_MOUNT_PITCH_DEGREES;
        config.MountPose.MountPoseRoll = DriveConstants.GYRO_MOUNT_ROLL_DEGREES;
        PhoenixUtil.applyWithRetries(
            () -> pigeon.getConfigurator().apply(config, DriveConstants.CONFIG_TIMEOUT_SECONDS),
            "Pigeon 2 (CAN " + DriveConstants.GYRO_CAN_ID + ")");
    }

    @Override
    public void updateInputs(GyroIOInputs inputs) {
        StatusCode status = BaseStatusSignal.refreshAll(yaw, yawVelocity);
        inputs.connected = connectedDebouncer.calculate(status.isOK());
        inputs.yawDegrees = yaw.getValueAsDouble();
        inputs.yawVelocityDegreesPerSecond = yawVelocity.getValueAsDouble();
    }
}
```

Everything here is Chapter 28 and 29, on a third kind of device. Create the device once, as a field. Ask for its `StatusSignal`s once. Apply a full configuration in the constructor, with retries. Refresh both signals together every loop, and turn "did it answer?" into a debounced `connected`. The units are on the signals: `getYaw()` is an `Angle` in degrees, and `getAngularVelocityZWorld()` is an `AngularVelocity` in degrees per second, so `getValueAsDouble()` gives degrees, which is what the input names promise.

`getAngularVelocityZWorld` is "the turn rate around the **world's** vertical axis," which on a flat robot is the yaw rate. Nothing reads it yet. It is in the log because the next chapters will want it (Chapter 31 for checking the wheels against the gyro, and it is a good thing to graph when the robot gets hit), and an input that was not logged at the time can never be added to an old log later.

### Step 4: The heading, in `Drive`

`Drive.java`. The constructor takes a `GyroIO` first, and the heading code goes into `periodic`. Here is the whole file:

```java
package frc.robot.subsystems.drive;

import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.math.kinematics.ChassisSpeeds;
import edu.wpi.first.math.kinematics.SwerveDriveKinematics;
import edu.wpi.first.math.kinematics.SwerveModuleState;
import edu.wpi.first.wpilibj.Alert;
import edu.wpi.first.wpilibj.Alert.AlertType;
import edu.wpi.first.wpilibj.DriverStation;
import edu.wpi.first.wpilibj2.command.Command;
import edu.wpi.first.wpilibj2.command.Commands;
import edu.wpi.first.wpilibj2.command.SubsystemBase;
import org.littletonrobotics.junction.Logger;

/** The Mini Swerve's drive: four modules, a gyro, and the swerve math (Chapters 28 to 30). */
public class Drive extends SubsystemBase {
    private final GyroIO gyroIO;
    private final GyroIOInputsAutoLogged gyroInputs = new GyroIOInputsAutoLogged();
    private final Alert gyroSilentAlert = new Alert(
        "Pigeon 2 (CAN " + DriveConstants.GYRO_CAN_ID + ") is not answering. The heading comes from the wheels.",
        AlertType.kWarning);

    // Always in this order: front left, front right, back left, back right (Section 28.3).
    private final Module[] modules;
    // Our own kinematics object: it remembers each wheel's last angle (Section 29.6).
    private final SwerveDriveKinematics kinematics = DriveConstants.createKinematics();

    // The heading is the raw heading plus an offset (Section 30.4). The raw heading is the Pigeon's yaw,
    // or, while the Pigeon is silent, carried on from the wheels. The offset is set by resetHeading.
    private Rotation2d rawHeading = Rotation2d.kZero;
    private Rotation2d headingOffset = Rotation2d.kZero;

    public Drive(GyroIO gyroIO, ModuleIO frontLeftIO, ModuleIO frontRightIO, ModuleIO backLeftIO, ModuleIO backRightIO) {
        this.gyroIO = gyroIO;
        modules = new Module[] {
            new Module(frontLeftIO, DriveConstants.FRONT_LEFT),
            new Module(frontRightIO, DriveConstants.FRONT_RIGHT),
            new Module(backLeftIO, DriveConstants.BACK_LEFT),
            new Module(backRightIO, DriveConstants.BACK_RIGHT)
        };
    }

    @Override
    public void periodic() {
        // Read everything first: the modules, then the gyro (Section 29.8's "read, compute, act").
        for (Module module : modules) {
            module.periodic();
        }
        gyroIO.updateInputs(gyroInputs);
        Logger.processInputs("Drive/Gyro", gyroInputs);
        updateRawHeading();

        // Disabled means stopped. Then nothing old is waiting in a motor when the robot is enabled again.
        if (DriverStation.isDisabled()) {
            stop();
        }

        Logger.recordOutput("Drive/MeasuredStates", getModuleStates());
        Logger.recordOutput("Drive/MeasuredSpeeds", getChassisSpeeds());
        Logger.recordOutput("Drive/Heading", getHeading());
        Logger.recordOutput("Drive/HeadingDegrees", getHeading().getDegrees());
    }

    /** The Pigeon's yaw if it is answering; if not, carry the last heading on by what the wheels say (Section 30.4). */
    private void updateRawHeading() {
        if (gyroInputs.connected) {
            rawHeading = Rotation2d.fromDegrees(gyroInputs.yawDegrees);
        } else {
            double turnedRadians = getChassisSpeeds().omegaRadiansPerSecond * DriveConstants.LOOP_SECONDS;
            rawHeading = rawHeading.plus(Rotation2d.fromRadians(turnedRadians));
        }
        gyroSilentAlert.set(!gyroInputs.connected);
    }

    /** Which way the robot faces on the field: 0 is away from the blue wall, counterclockwise positive. */
    public Rotation2d getHeading() {
        return rawHeading.plus(headingOffset);
    }

    /**
     * Say which way the robot faces on the field, right now. The Pigeon's own count is left alone (Section 30.4).
     *
     * @param heading the robot's true field heading at this moment
     */
    public void resetHeading(Rotation2d heading) {
        headingOffset = heading.minus(rawHeading);
        System.out.println("Heading reset to " + heading.getDegrees() + " degrees");
    }

    /**
     * Move the robot at these speeds, relative to the robot itself: forward and left in meters per second,
     * counterclockwise in radians per second. Call it every loop.
     *
     * @param speeds how the robot should move
     */
    public void runVelocity(ChassisSpeeds speeds) {
        // Plan for the turning that happens between loops, so driving while spinning goes straight (Section 30.7).
        ChassisSpeeds discreteSpeeds = ChassisSpeeds.discretize(speeds, DriveConstants.LOOP_SECONDS);
        // Inverse kinematics (Section 29.2): a new array, one state per module, in the modules' order.
        SwerveModuleState[] states = kinematics.toSwerveModuleStates(discreteSpeeds);
        // If any wheel is asked to beat its free speed, slow all four together. This changes our array (Section 29.7).
        SwerveDriveKinematics.desaturateWheelSpeeds(states, DriveConstants.FREE_SPEED_METERS_PER_SECOND);
        Logger.recordOutput("Drive/RequestedSpeeds", speeds);
        Logger.recordOutput("Drive/DiscreteSpeeds", discreteSpeeds);
        Logger.recordOutput("Drive/SetpointStates", states);

        for (int i = 0; i < modules.length; i++) {
            modules[i].runSetpoint(states[i]);
        }

        // The modules optimized each state in place, so the same array now holds what they really did.
        Logger.recordOutput("Drive/OptimizedStates", states);
    }

    /**
     * Move the robot at these speeds, relative to the field: +x away from the blue wall, +y to a blue
     * driver's left, counterclockwise positive. Uses the heading to turn them into robot speeds (Section 30.3).
     *
     * @param fieldSpeeds how the robot should move across the field
     */
    public void runFieldRelative(ChassisSpeeds fieldSpeeds) {
        Logger.recordOutput("Drive/FieldRequestedSpeeds", fieldSpeeds);
        runVelocity(ChassisSpeeds.fromFieldRelativeSpeeds(fieldSpeeds, getHeading()));
    }

    /** Zero volts on all eight motors. */
    public void stop() {
        for (Module module : modules) {
            module.stop();
        }
    }

    /** Stand still, and keep the sticks' default command away, for as long as this runs (Section 30.8). */
    public Command holdStill() {
        return run(this::stop).withName("Hold Still");
    }

    /** Every module's measured speed and angle, in the book's order. A new array every call (Section 29.7). */
    public SwerveModuleState[] getModuleStates() {
        SwerveModuleState[] states = new SwerveModuleState[modules.length];
        for (int i = 0; i < modules.length; i++) {
            states[i] = modules[i].getState();
        }
        return states;
    }

    /** Forward kinematics: how the robot is really moving, worked out from its four wheels. Robot-relative. */
    public ChassisSpeeds getChassisSpeeds() {
        return kinematics.toChassisSpeeds(getModuleStates());
    }

    /** Hold the robot at one robot-relative speed while the button is held: the kinematics check (Section 29.9). */
    public Command kinematicsCheck(String name, ChassisSpeeds speeds) {
        return runEnd(() -> runVelocity(speeds), this::stop).withName(name);
    }

    // motorCheck() and spinAlone(...) are unchanged from Chapter 29.
}
```

(The listing leaves out `motorCheck()` and `spinAlone(...)` to save a page; keep yours exactly as they were. `Commands` is still imported because `motorCheck` uses it.)

Walk through what is new:

- **The constructor** takes the `GyroIO` first, then the four modules. Every place that builds a `Drive` has to change: `RobotContainer` (Step 7) and two tests (Section 30.10). The compiler will find them for you.
- **`periodic()`** reads the modules first, then the gyro, then works out the raw heading. The order matters: the backup heading uses `getChassisSpeeds()`, which needs the modules' fresh readings from this loop.
- **`updateRawHeading()`** is Section 30.4's two cases, in five lines. While the Pigeon answers, `rawHeading` holds its count exactly as it is, 370 degrees and all (`Rotation2d.fromDegrees` keeps the number you give it, Section 29.4). That is fine, because `Rotation2d.plus` adds two angles and wraps the answer: the backup's raw heading, and the heading `getHeading()` returns, always read between -180 and 180 degrees, however many times the robot has spun.
- **`getHeading()` and `resetHeading()`** are Section 30.4's offset, written with `Rotation2d`'s `plus` and `minus`. `heading.minus(rawHeading)` is "how much to add to the raw heading to get this heading." Every `Rotation2d` here is immutable (Chapter 14), so each line makes a new one, and nobody outside `Drive` can change the heading by changing an object they were handed.
- **`runVelocity`** gained one line at the top, `discretize`, and one more log: `Drive/RequestedSpeeds` is what the caller asked for, `Drive/DiscreteSpeeds` what was actually sent to the kinematics. Graph both while driving and spinning, and the difference is Section 30.7's small sideways push.
- **`runFieldRelative`** is Section 30.3, one line, with a log of the field speeds first. It calls `runVelocity`, so field-oriented driving gets `discretize` and the desaturating too.
- **`holdStill()`** is a command that does nothing but stop the motors, every loop. It **requires** `Drive` (`run` on a subsystem adds it), and that is its whole purpose, explained in Step 7.

> **The heading is not logged as an input**
>
> AdvantageKit logs `Drive/Gyro/YawDegrees`, the raw count from the Pigeon, as an input. `Drive/Heading` is an **output**: your code worked it out, from that input and from the offset. That is Chapter 25's line between inputs and outputs. When you replay a log, the yaw comes from the log, and the heading is worked out again by today's code. If you change how the heading is computed and replay an old match, you see what the new code **would** have done. That is how teams debug a "the controls went backward in match 14" report.

### Step 5: `FieldDirections`

The alliance logic gets a home of its own, because Chapter 32's paths will need the same "are we red?" answer. Create a `util` folder in `src/main/java/frc/robot` (the Explorer had one for `TunableNumber`, Chapter 24), and in it `FieldDirections.java`:

```java
package frc.robot.util;

import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.math.kinematics.ChassisSpeeds;
import edu.wpi.first.wpilibj.DriverStation;
import edu.wpi.first.wpilibj.DriverStation.Alliance;
import java.util.Optional;

/** The field from a driver's point of view: which alliance we are, and which way is "away from me" (Chapter 30). */
public final class FieldDirections {
    private FieldDirections() {}

    /** Are we on the red alliance right now? Ask every loop: the answer can change (Section 30.2). */
    public static boolean isRed() {
        return isRed(DriverStation.getAlliance());
    }

    /**
     * Is this alliance red? No answer yet counts as blue, which flips nothing (Section 30.5).
     *
     * @param alliance the Driver Station's answer, which may be empty
     */
    public static boolean isRed(Optional<Alliance> alliance) {
        return alliance.orElse(Alliance.Blue) == Alliance.Red;
    }

    /** The alliance as text for the log and the dashboard: "Red", "Blue", or "Unknown". */
    public static String describe(Optional<Alliance> alliance) {
        return alliance.map(Alliance::name).orElse("Unknown");
    }

    /**
     * Turn speeds in the driver's directions (away from me, to my left) into field speeds (Section 30.2).
     * On blue they are the same. On red, the driver looks down the field the other way. Spin never flips.
     *
     * @param driverSpeeds away, left, and counterclockwise, as the driver means them
     * @param red true if we are on the red alliance
     * @return a new ChassisSpeeds in the field frame
     */
    public static ChassisSpeeds driverToField(ChassisSpeeds driverSpeeds, boolean red) {
        double flip = red ? -1.0 : 1.0;
        return new ChassisSpeeds(
            flip * driverSpeeds.vxMetersPerSecond,
            flip * driverSpeeds.vyMetersPerSecond,
            driverSpeeds.omegaRadiansPerSecond);
    }

    /**
     * The field heading that points straight away from this alliance's wall (Section 30.4).
     *
     * @param red true if we are on the red alliance
     */
    public static Rotation2d awayFromDriver(boolean red) {
        return red ? Rotation2d.k180deg : Rotation2d.kZero;
    }
}
```

- **Two `isRed` methods**, overloaded (Chapter 11). The one with no parameters asks the Driver Station; the one with a parameter does the deciding, and is a **pure function** (Chapter 23): give it the same box, and it gives the same answer, with no robot and no Driver Station. That is the `Optional` parameter Section 30.5 promised, there so a test can hand it `Optional.empty()`.
- **`driverToField` always returns a new `ChassisSpeeds`**, even on blue, where it could have returned the same object. Section 29.7's rule: a caller who changes the answer should never change your argument by accident. `ChassisSpeeds` has public fields anyone can assign, so this one is worth the extra line.
- **`awayFromDriver`** uses two of `Rotation2d`'s ready-made constants, `kZero` and `k180deg`, the same kind as `kCCW_90deg` in Chapter 29's tests.

### Step 6: `DriveWithSticks`

Create a `commands` folder in `src/main/java/frc/robot` (the Mini Swerve has not needed one yet), and in it `DriveWithSticks.java`. The Explorer had a command with the same name (Chapter 20), and the same job; here it drives a very different robot:

```java
package frc.robot.commands;

import edu.wpi.first.math.MathUtil;
import edu.wpi.first.math.kinematics.ChassisSpeeds;
import edu.wpi.first.wpilibj.Alert;
import edu.wpi.first.wpilibj.Alert.AlertType;
import edu.wpi.first.wpilibj.DriverStation;
import edu.wpi.first.wpilibj.DriverStation.Alliance;
import edu.wpi.first.wpilibj2.command.Command;
import frc.robot.Constants.OperatorConstants;
import frc.robot.subsystems.drive.Drive;
import frc.robot.util.FieldDirections;
import java.util.Optional;
import java.util.function.BooleanSupplier;
import java.util.function.DoubleSupplier;
import org.littletonrobotics.junction.Logger;

/** Teleop swerve driving: field-oriented, or robot-oriented while the driver asks for it (Chapter 30). */
public class DriveWithSticks extends Command {
    // Learner limits for the first drives (Section 30.9). The Mini Swerve could do about 3.1 m/s and 11 rad/s.
    public static final double TOP_SPEED_METERS_PER_SECOND = 1.0;
    public static final double TOP_TURN_RADIANS_PER_SECOND = Math.PI;   // half a turn per second
    public static final double SLOW_MODE_SCALE = 0.4;

    private final Drive drive;
    private final DoubleSupplier away;
    private final DoubleSupplier left;
    private final DoubleSupplier turn;
    private final BooleanSupplier slowMode;
    private final BooleanSupplier robotOriented;

    private final Alert noAllianceAlert =
        new Alert("No alliance color yet: the sticks drive as if you were on blue.", AlertType.kWarning);

    /**
     * @param drive the drive to move
     * @param away how hard the left stick is pushed away from the driver, -1 to 1
     * @param left how hard the left stick is pushed to the driver's left, -1 to 1
     * @param turn how hard the right stick is pushed for counterclockwise, -1 to 1
     * @param slowMode true while the driver wants fine control
     * @param robotOriented true while the driver wants the sticks to mean the robot's own directions
     */
    public DriveWithSticks(
            Drive drive,
            DoubleSupplier away,
            DoubleSupplier left,
            DoubleSupplier turn,
            BooleanSupplier slowMode,
            BooleanSupplier robotOriented) {
        this.drive = drive;
        this.away = away;
        this.left = left;
        this.turn = turn;
        this.slowMode = slowMode;
        this.robotOriented = robotOriented;
        addRequirements(drive);
    }

    @Override
    public void execute() {
        ChassisSpeeds driverSpeeds = shapeSticks(
            away.getAsDouble(), left.getAsDouble(), turn.getAsDouble(), slowMode.getAsBoolean());

        // Ask the Driver Station once per loop. The answer may be "not yet" (Section 30.5).
        Optional<Alliance> alliance = DriverStation.getAlliance();
        noAllianceAlert.set(alliance.isEmpty());
        Logger.recordOutput("DriveWithSticks/Alliance", FieldDirections.describe(alliance));
        Logger.recordOutput("DriveWithSticks/DriverSpeeds", driverSpeeds);

        if (robotOriented.getAsBoolean()) {
            Logger.recordOutput("DriveWithSticks/Mode", "Robot-oriented");
            drive.runVelocity(driverSpeeds);
        } else {
            Logger.recordOutput("DriveWithSticks/Mode", "Field-oriented");
            drive.runFieldRelative(FieldDirections.driverToField(driverSpeeds, FieldDirections.isRed(alliance)));
        }
    }

    @Override
    public void end(boolean interrupted) {
        noAllianceAlert.set(false);
        drive.stop();
    }

    /**
     * Turn three stick readings into speeds in the driver's directions (Section 30.6): a round deadband,
     * a squared input curve, the top speeds, and slow mode. A pure function, so the tests can check it.
     *
     * @param away the left stick's push away from the driver, -1 to 1
     * @param left the left stick's push to the driver's left, -1 to 1
     * @param turn the right stick's push for counterclockwise, -1 to 1
     * @param slow true for slow mode
     * @return away, left, and counterclockwise speeds, in meters per second and radians per second
     */
    static ChassisSpeeds shapeSticks(double away, double left, double turn, boolean slow) {
        double scale = slow ? SLOW_MODE_SCALE : 1.0;

        // The left stick is one arrow: a length (capped at 1) and a direction.
        double push = Math.min(Math.hypot(away, left), 1.0);
        double direction = Math.atan2(left, away);
        push = MathUtil.applyDeadband(push, OperatorConstants.STICK_DEADBAND);
        double speed = push * push * TOP_SPEED_METERS_PER_SECOND * scale;

        // The right stick is one number: square it, and keep its sign.
        double turnPush = MathUtil.applyDeadband(turn, OperatorConstants.STICK_DEADBAND);
        double turnRate = Math.copySign(turnPush * turnPush, turnPush) * TOP_TURN_RADIANS_PER_SECOND * scale;

        return new ChassisSpeeds(speed * Math.cos(direction), speed * Math.sin(direction), turnRate);
    }
}
```

Read `execute()` aloud: "Shape the sticks into the driver's speeds. Ask which alliance we are, once; warn if nobody knows; log it. If the driver holds robot-oriented, send the speeds straight to the robot. Otherwise flip them for our alliance and send them as field speeds." Every line is a section of this chapter.

A few details:

- **The command takes suppliers, not numbers** (Chapter 19). It reads the sticks itself, every loop, through `getAsDouble()`. A `Trigger` is a `BooleanSupplier` too, so `controller.rightBumper()` can be passed straight in, as on the Explorer.
- **The minus signs are not in here.** The command speaks the driver's language, "away" and "left," and `RobotContainer` does the controller's minus signs when it builds the suppliers. That keeps controller quirks in one place: if your team switches to a different controller, nothing in this file changes.
- **`shapeSticks` is `static` and package-private**, and uses nothing but its parameters and constants, so `DriveWithSticksTest` can call it with made-up stick readings (Chapter 23's pure functions).
- **`Math.atan2(left, away)`**: `y` first, as in Chapter 29. Then `speed * Math.cos(direction)` and `speed * Math.sin(direction)` put the arrow back together. When the stick is centered, `atan2(0.0, 0.0)` is `0.0`, which is harmless, because `speed` is zero anyway.
- **There is no `isFinished()`**: a default command never finishes by itself (Chapter 20). It ends only when something else needs the drive, and then `end` stops the motors and clears its alert.

> **Where do the driving numbers live?**
>
> Chapter 21's rule: a number lives with the thing it describes. The top speeds and slow mode are rules about **driving with sticks**, so they live in `DriveWithSticks`, as on the Explorer. The deadband is about the **controller**, so it lives in `OperatorConstants`. The loop time and the Pigeon's ID are facts about the **drive**, so they live in `DriveConstants`. If you ever find yourself hunting through three files for "the number that makes it faster," that rule is the map.

### Step 7: `RobotContainer`

Here is the whole file, so you can match yours:

```java
package frc.robot;

import edu.wpi.first.math.kinematics.ChassisSpeeds;
import edu.wpi.first.wpilibj.RobotController.RadioLEDState;
import edu.wpi.first.wpilibj2.command.Command;
import edu.wpi.first.wpilibj2.command.Commands;
import edu.wpi.first.wpilibj2.command.button.CommandXboxController;
import edu.wpi.first.wpilibj2.command.button.RobotModeTriggers;
import frc.robot.Constants.OperatorConstants;
import frc.robot.Constants.RobotMode;
import frc.robot.commands.DriveWithSticks;
import frc.robot.subsystems.drive.Drive;
import frc.robot.subsystems.drive.DriveConstants;
import frc.robot.subsystems.drive.DriveConstants.ModuleConstants;
import frc.robot.subsystems.drive.GyroIO;
import frc.robot.subsystems.drive.GyroIOPigeon2;
import frc.robot.subsystems.drive.ModuleIO;
import frc.robot.subsystems.drive.ModuleIOSim;
import frc.robot.subsystems.drive.ModuleIOTalonFX;
import frc.robot.subsystems.roborio.RoboRio;
import frc.robot.subsystems.roborio.RoboRioIO;
import frc.robot.subsystems.roborio.RoboRioIOReal;
import frc.robot.subsystems.roborio.RoboRioIOSim;
import frc.robot.util.FieldDirections;

/** Builds the Mini Swerve's subsystems and commands, and ties them to the controller (Chapter 21). */
public class RobotContainer {
    private final RoboRio roboRio;
    private final Drive drive;

    private final CommandXboxController controller =
        new CommandXboxController(OperatorConstants.DRIVER_CONTROLLER_PORT);

    // The autonomous routine, for now: the RADIO light shows green, and the robot holds still.
    private final Command autoLight;

    /** Build the robot that Constants.ROBOT_MODE asks for. Robot.java uses this one. */
    public RobotContainer() {
        this(Constants.ROBOT_MODE);
    }

    /**
     * Build the real robot, the simulated one, or a robot for replaying a log.
     * Package-private, so tests in frc.robot can ask for any of them.
     *
     * @param mode which robot to build
     */
    RobotContainer(RobotMode mode) {
        // Which hardware? Decide here, once. Nothing else needs to know (Chapter 25).
        RoboRioIO roboRioIO = switch (mode) {
            case REAL -> new RoboRioIOReal();
            case SIM -> new RoboRioIOSim();
            case REPLAY -> new RoboRioIO() {};   // no hardware: the log fills in the inputs
        };
        roboRio = new RoboRio(roboRioIO);

        GyroIO gyroIO = switch (mode) {
            case REAL -> new GyroIOPigeon2();
            case SIM -> new GyroIO() {};      // no pretend Pigeon: the heading comes from the pretend wheels (Section 30.4)
            case REPLAY -> new GyroIO() {};
        };
        drive = new Drive(
            gyroIO,
            moduleIO(mode, DriveConstants.FRONT_LEFT),
            moduleIO(mode, DriveConstants.FRONT_RIGHT),
            moduleIO(mode, DriveConstants.BACK_LEFT),
            moduleIO(mode, DriveConstants.BACK_RIGHT));
        System.out.println("Robot mode: " + mode);

        // Holding still is part of the routine: without it, the sticks would drive in autonomous.
        autoLight = roboRio.showColor(RadioLEDState.kGreen)
            .alongWith(drive.holdStill())
            .withName("Auto Light");

        configureBindings();
    }

    /** Which hardware for one swerve module? The same three-way choice as every IO (Chapter 25). */
    private static ModuleIO moduleIO(RobotMode mode, ModuleConstants module) {
        return switch (mode) {
            case REAL -> new ModuleIOTalonFX(module);
            case SIM -> new ModuleIOSim();
            case REPLAY -> new ModuleIO() {};
        };
    }

    /**
     * Tie the controller's buttons to commands. The driver's controls:
     *
     * <pre>
     * Teleop, Test   left stick     Drive: push the way you want to go (field-oriented)
     * Teleop, Test   right stick X  Spin: left is counterclockwise
     * Teleop, Test   right bumper   Slow mode (hold)
     * Teleop, Test   left bumper    Robot-oriented: the sticks mean the robot's own directions (hold)
     * Not auto       Start          Reset heading: "the robot faces straight away from me now"
     * Teleop         A              RADIO light orange (hold)
     * Test           A              Motor check: every motor alone, in order (hold; let go to stop)
     * Test           X              Kinematics check: forward (hold)
     * Test           Y              Kinematics check: slide left (hold)
     * Test           B              Kinematics check: spin counterclockwise (hold)
     * </pre>
     */
    private void configureBindings() {
        // The sticks: the drive's default command, whenever nothing else needs the drive (Section 30.6).
        // The minus signs turn the controller's directions into the driver's: away, left, counterclockwise.
        drive.setDefaultCommand(new DriveWithSticks(
            drive,
            () -> -controller.getLeftY(),
            () -> -controller.getLeftX(),
            () -> -controller.getRightX(),
            controller.rightBumper(),
            controller.leftBumper()));

        // Any mode except autonomous: Start says "the robot faces straight away from me now" (Section 30.4).
        // Works while disabled, so the driver can line up and reset before enabling.
        controller.start().and(RobotModeTriggers.autonomous().negate()).onTrue(
            Commands.runOnce(() -> drive.resetHeading(FieldDirections.awayFromDriver(FieldDirections.isRed())))
                .ignoringDisable(true)
                .withName("Reset Heading"));

        // Teleop: hold A to light the RADIO light orange. Proof that the controller reaches the roboRIO.
        controller.a().and(RobotModeTriggers.teleop())
            .whileTrue(roboRio.showColor(RadioLEDState.kOrange).withName("Hello Light"));

        // Test: hold A to spin every motor alone, wheels in the air. Let go, and everything stops.
        controller.a().and(RobotModeTriggers.test()).whileTrue(drive.motorCheck());

        // Test: hold X, Y, or B to run the swerve math at a gentle speed, wheels in the air (Section 29.9).
        controller.x().and(RobotModeTriggers.test()).whileTrue(drive.kinematicsCheck(
            "Check Forward", new ChassisSpeeds(DriveConstants.CHECK_METERS_PER_SECOND, 0.0, 0.0)));
        controller.y().and(RobotModeTriggers.test()).whileTrue(drive.kinematicsCheck(
            "Check Left", new ChassisSpeeds(0.0, DriveConstants.CHECK_METERS_PER_SECOND, 0.0)));
        controller.b().and(RobotModeTriggers.test()).whileTrue(drive.kinematicsCheck(
            "Check Spin", new ChassisSpeeds(0.0, 0.0, DriveConstants.CHECK_RADIANS_PER_SECOND)));
    }

    /** The command to run in autonomous. */
    public Command getAutonomousCommand() {
        return autoLight;
    }
}
```

What changed:

- **The gyro IO** gets the same three-way switch as every other IO. On a real robot, a Pigeon. In SIM and REPLAY, Chapter 25's empty anonymous class, `new GyroIO() {}`: in SIM it never connects, so the heading comes from the wheels; in REPLAY, the log fills in its inputs.
- **The default command.** The three lambdas are where the controller's minus signs live (Section 30.6). The deadband is **not** in the lambdas, as it was on the Explorer: a round deadband needs both of the left stick's axes at once, so it lives inside `shapeSticks`.
- **Start resets the heading.** `Commands.runOnce` (Chapter 21) runs one line, once, when Start is pressed. It does **not** require `drive`, on purpose: it only changes a number inside `Drive`, so it should not interrupt the driving command. `ignoringDisable(true)` lets it run while the robot is disabled, so the driver can line the robot up, press Start, and only then enable. It is blocked in autonomous, like the Explorer's pose reset (Chapter 21): from Chapter 32 on, an autonomous routine sets the robot's starting heading itself, and a driver's thumb on Start must not undo it.
- **Autonomous holds still.** A default command runs whenever no other command requires its subsystem, and that includes autonomous. Chapter 27's Auto Light only lit the RADIO light, so in autonomous, `DriveWithSticks` would have been running, and anyone touching the sticks could drive the robot during "autonomous." Whatever the Driver Station does with joysticks during a real match, the code should not depend on it. So the routine now runs `drive.holdStill()` **alongside** the light (Chapter 21's parallel group). It requires the drive, so the default command steps aside until autonomous ends. The Explorer learned the same lesson with Sit Still, in Chapter 24.

> **The controls table is getting long**
>
> Ten rows, and two of them (A in Teleop and A in Test) are the same button. This is normal for a robot in development, and the Javadoc table is how your team keeps track of it. Before an event, most teams print this table and tape it to the controller. Keep it true: Chapter 21's Collab showed what happens when two people each bind the same button, and neither updates the table.

### Step 8: Simulate first

Build. The compiler stops at two tests that still build a `Drive` with four arguments: `MotorCheckTest` and `DriveTest`. Section 30.10 fixes them properly; for now, add `new GyroIO() {}` as the first argument in each, and build again.

Run **WPILib: Simulate Robot Code**. In the Simulation GUI, set up your controller (Section 8.2) and pick **Teleop**.

**First, robot-oriented.** In AdvantageScope, **File** > **Connect to Simulator**, open a **Swerve** tab, and add `RealOutputs` > `Drive` > `MeasuredStates` as before. Now also drag in **`Drive/Heading`**: the Swerve tab uses a rotation source to turn its little robot on the screen, so you can see which way the robot faces. (The tab shows the robot turning and its module arrows, not the robot moving across a field. A field view needs to know **where** the robot is, which is Chapter 31.) Imagine you are sitting at the bottom of the screen, behind the blue wall, so "away from you" is up.

Enable. Hold the **left bumper** (robot-oriented) and spin the robot a half turn with the right stick, so it faces down the screen, toward you. Push the left stick up. The module arrows point **down** the screen: the robot's own forward, toward you. That is Section 30.1's problem, live.

**Then field-oriented.** Let go of the left bumper and push the left stick up. The arrows point **up** the screen, away from you, even though the robot faces you: every wheel is rolling the robot backward. Now keep the stick up and spin with the right stick. The robot turns on the screen, each module arrow swings around underneath it, and together they keep pointing up. This is the moment the chapter has been building to, even in a simulator.

> **Which way is "up" in the Swerve tab?**
>
> Once you add `Drive/Heading` as its rotation source, the Swerve tab turns its robot by the heading, so a robot at heading 0 points at field +x, "away from a blue driver." If your tab draws heading 0 pointing some other way, its **Orientation** option turns the whole picture. Pick one that puts +x at the top, and use it every time.

**The alliance.** In AdvantageScope's sidebar, find `RealOutputs` > `DriveWithSticks` > `Alliance`. It says `Red`, `Blue`, or `Unknown`, from the alliance station in the Simulation GUI's **FMS** window. Make it blue (if it says `Unknown`, the "No alliance color yet" warning is up, and the robot drives as blue anyway). Then switch the station to **red**, and push the stick up again. The arrows point **down** the screen.

Nothing is broken. The code now believes you are standing behind the **red** wall, at the top of the screen, looking down the field, and "away from you" is toward the blue wall. The field did not change; where the code thinks you are standing did. On a real field, the driver really is standing there, and this flip is exactly right. In your shop, where the driver stands in the same place whatever the station says, it is a trap, and Section 30.9 shows how Start gets you out of it. Switch back to blue before you go on.

**`discretize`.** Graph `Drive/RequestedSpeeds` and `Drive/DiscreteSpeeds` on a Line Graph, just their y. Drive straight while spinning: the two lines separate slightly. Drive without spinning: they lie on top of each other.

Commit:

```bash
git add .
git commit -m "Ch30: Pigeon 2 heading, field-oriented DriveWithSticks, and the red alliance flip"
```

---

## 30.9 On the Floor: The First Drive

The simulator proved the code drives the way the math says. Now the real robot comes off its blocks. This section goes slowly on purpose: first the Pigeon on its own, then field-oriented driving on blocks, and only then the floor.

### Driving rules

Chapter 27's safety rules still hold: safety glasses on, the robot disabled before anyone's hands go near it, and every enable announced out loud. A robot that drives across the floor adds these:

1. **A clear space.** At least 4 meters by 4 meters, with nothing breakable and no cables on the floor. Tape the corners. If your shop has a practice carpet, use it.
2. **Two jobs, two people.** The **driver** holds the controller and watches the robot. The **safety person** stands at the Driver Station laptop with a finger over the **space bar**, which is the emergency stop (Chapter 27), and watches the robot too. If either of them says "stop," the safety person presses it. No discussion first.
3. **Everyone else stays behind the driver**, outside the taped area. Nobody walks into the space while the robot is enabled, for any reason. A robot that has stopped can start again; disable it first, then walk in.
4. **Learner speeds.** `DriveWithSticks` starts at 1 meter per second and half a turn per second. Do not change them for the first drives (when to raise them is at the end of this section).
5. **Never drive at people**, even slowly, even as a joke. The robot does what the code says, and the code can be wrong.
6. **Disable when you are done**, before you put the controller down. A controller set down on a table can push a stick.

> **E-stop or disable?**
>
> Chapter 27: **Space** is the emergency stop. It stops the robot, and the roboRIO must be rebooted before it can be enabled again. **Enter** disables, which also stops every motor, and you can enable again a moment later. For "the robot is about to hit something," use Space: it is one big key, and you will not miss it. For "we are done with this drive," use Enter.

### Step 1: Cut the cable

So far, the laptop has talked to the roboRIO over a USB cable (Chapter 27). A robot on the floor cannot drag a cable around, so the Driver Station has to reach it over Wi-Fi.

On an FRC robot, that is the **robot radio**'s job: a small Wi-Fi radio on the robot, plugged into the roboRIO's Ethernet port. For practice away from an event, teams configure it with their team number so the laptop can connect, usually through a second radio set up as an access point. The steps depend on which radio your team has, and they change from season to season, so follow WPILib's **Programming your Radio** page (in the Additional Resources) for yours, with your mentor. Radio setup is a mentor job in most teams; you need to know only three things:

- The laptop connects to the robot's network (over Wi-Fi, or by Ethernet to the access point), and the Driver Station, set to your team number, finds the robot the same way it did over USB. The **Communications** and **Robot Code** lights go green.
- Deploying works over the network too, with no changes: Chapter 27's deploy tries the USB address and the network addresses at once.
- Wireless is a little less reliable than a cable. If the Driver Station loses the robot for more than a moment, the robot disables itself (Chapter 28's heartbeat). That is a safety feature, not a bug, but it means the first thing to check when "the robot just stopped" is the Communications light.

Do the Pigeon check and the blocks check below on the cable if you like. Switch to wireless before Step 4.

### Step 2: The Pigeon check

Deploy the `field-oriented` branch. In RioLog, check for `Robot mode: REAL`, and no "did not take its settings" message for the Pigeon. In Elastic or AdvantageScope, check that there is **no** "Pigeon 2 (CAN 0) is not answering" warning. If there is, the Pigeon is not on the bus as ID 0: back to Tuner X (Section 28.4), find it, and check its ID and wiring.

Robot **disabled**, on the floor. In AdvantageScope, graph `Drive/Gyro/YawDegrees` and `RealOutputs` > `Drive` > `HeadingDegrees`. Then:

1. **Leave it alone for one minute.** The yaw should barely change: a few hundredths of a degree is normal. Write the change on the fact sheet, as "Pigeon drift, 1 minute at rest." If it changes by whole degrees, the Pigeon is loose or being shaken (a fan, a motor someone is testing), or it is damaged.
2. **Turn the robot a quarter turn counterclockwise**, by hand, seen from above. The yaw must go **up**, by about 90. If it goes **down**, the Pigeon is mounted upside down: fix the mounting (or run Tuner X's mount calibration and copy the numbers into `DriveConstants`, Step 1 of Section 30.8), and check again.
3. **Turn it back.** The yaw returns to within a degree or so of where it started.

Then see the warning once, on purpose, so the whole team knows what it means before it ever shows up in a match. Do it the way Chapter 28's wrong-ID drill did, in code, not by pulling a connector: a CAN bus is a chain, and unplugging one device in the middle cuts off every device after it.

1. Make a throwaway branch: `git checkout -b pigeon-drill`.
2. In `DriveConstants`, change `GYRO_CAN_ID` from `0` to `9`. Deploy.
3. RioLog shows the "Pigeon 2 (CAN 9) did not take its settings after 5 tries" message from `PhoenixUtil`, and the dashboard shows the warning: "Pigeon 2 (CAN 9) is not answering. The heading comes from the wheels." `Drive/Gyro/Connected` is false.
4. Put it back: throw away the change with `git restore .`, then `git checkout field-oriented` and `git branch -D pigeon-drill`. Deploy again, and check the warning is gone.

### Step 3: Field-oriented, on blocks

Put the robot back on blocks, wheels clear, **facing away from the driver**. Teleop.

1. With the robot disabled, press **Start**. RioLog says `Heading reset to 0.0 degrees` (or `180.0` if the Driver Station's Team Station is set to red; either is fine for now). `HeadingDegrees` reads 0 or 180.
2. Say "Enabling!" and enable. Push the left stick **gently** away from you. All four wheels point straight ahead and roll forward. Let go: they stop, still pointing forward. Disable.
3. With the robot disabled, lift the robot with its blocks and turn the whole thing a **quarter turn counterclockwise**, so the robot's front points to the driver's left. `HeadingDegrees` goes up by about 90.
4. Enable. Push the left stick away from you again. This time, the wheels swing to point to the **robot's right**, which is away from the driver, and roll that way. Push the stick to your left: the wheels point to the robot's **front**. Disable.

| You push... | Robot facing away from you | Robot facing your left |
|---|---|---|
| Away | Wheels point to the robot's front | Wheels point to the robot's **right** |
| To your left | Wheels point to the robot's left | Wheels point to the robot's **front** |
| Toward you | Wheels point to the robot's back (or front, rolling backward) | Wheels point to the robot's left (or right, rolling backward) |

Remember `optimize` (Section 29.6): a wheel can point the opposite way and roll backward. Judge each wheel by which way it would **push** the robot. If the wheels follow the second column, field-oriented driving works on the real robot, and the floor is next.

### Step 4: The Start habit

Now the alliance. In the Driver Station's Operation tab, set **Team Station** to **Blue 1**. Robot on blocks, facing away from the driver, disabled. Press Start (`Heading reset to 0.0 degrees`). Enable, push away: wheels point forward. Disable.

Now change Team Station to **Red 1**, without pressing Start. `DriveWithSticks/Alliance` in the log changes to `Red`. Enable, push away from you: the wheels point to the robot's **back**. Disable.

This is the sim's trap from Section 30.8, on real hardware. The code now believes the driver is standing behind the red wall, looking the other way down the field, while the heading still says what was true for a blue driver. In a real match, the station is set before the robot is even turned on, and the driver really does stand behind the red wall. In a shop, the station is just a dropdown, and the driver never moves.

The fix is the habit this whole step is for: **line up, press Start, then enable.** Press Start now (`Heading reset to 180.0 degrees`), enable, and push away: the wheels point forward again. Whatever the station says, pressing Start with the robot facing away from you makes the controls right for you.

Write it on the fact sheet, and on a piece of tape on the controller: **"Line up. Start. Then enable."**

### Step 5: The first drive

Robot on the floor, in the middle of the taped area, facing away from the driver. Wireless. Driver and safety person in place. Everyone else behind the driver.

1. Press Start. Say "Enabling!" Enable.
2. **Slow mode first.** Hold the right bumper, and push the left stick gently away from you. The robot creeps away. Let go: it stops. Pull back: it comes back. Push left, then right. Get a feel for it.
3. **A square without turning.** Let go of slow mode. Drive a square about 2 meters on a side: away, left, toward you, right. The robot never turns. On a tank drive, this is impossible.
4. **A square while turning.** Now drive the same square while slowly spinning the robot with the right stick. The square should look the same; only the robot's direction changes. This is field-oriented driving doing its job.
5. **Face a target.** Put a cone or a water bottle at the edge of the area. Drive a circle around the middle of the area while keeping the robot's front pointed at the cone the whole way. This is hard at first. It is also exactly what a competition driver does while lining up a shot.
6. **Robot-oriented.** Hold the left bumper and drive the square again. Notice how much harder it is once the robot is not facing away from you.

Disable. Swap drivers. Everyone on the team who wants to drive gets five minutes.

### Step 6: Straight while spinning

Put a strip of tape on the floor, 3 meters long, pointing away from the driver. Start with the robot at the near end, on the line. Press Start. Drive along the line, away from you, with full stick, while spinning the robot with **half** right stick the whole way. Watch where it ends up: how far from the end of the tape, and to which side? Do it three times and write down the sideways miss on the fact sheet.

Section 30.7 says the robot should come out close to the line, with the remaining miss **toward the direction it was spinning**. Practice 4 has you take `discretize` out, on a practice branch, and do it again, so you can see how much that one line was doing on your robot.

### Step 7: What the carpet takes away

Chapter 29 asked you to write down the spin speed (`MeasuredSpeeds` omega) the robot reached on blocks when you held B, at 1 radian per second. Now measure what it gets on the floor:

1. In AdvantageScope, graph `RealOutputs` > `Drive` > `RequestedSpeeds` and `MeasuredSpeeds`, their omega (and later their x).
2. In the middle of the area, hold the right stick **all the way** for three seconds: a request of π (about 3.14) radians per second. Read the measured omega once it settles.
3. Then drive away from you at full stick for two seconds (1.0 meter per second), and read the measured x.

Write both on the fact sheet, next to Chapter 29's number from the blocks. On carpet, with the robot's weight on its wheels, expect the measured speeds to be somewhat lower than asked for. Why? Look at what the drive motors get: volts = speed × kV (Section 29.6), a feedforward from the **data sheet**, with no kS for friction and no feedback to notice it fell short. On blocks, nothing pushed back. On carpet, friction and the robot's own weight do, and nothing in the code makes up for it. The driver does not mind: if the robot is a bit slow, they push the stick a bit further, and their thumb closes the loop. An autonomous routine has no thumb. In Chapter 32, the code will compare the robot's pose with its path and close the gap itself, and in Chapter 33 you will make that gap smaller, by measuring kS, kV, and kA on this robot with SysId and moving the wheel speed control into the Talon FX.

### When something is wrong

| What you see | What it usually means |
|---|---|
| Pushing away drives the robot **toward** you, right after pressing Start | Start was pressed with the robot facing you, or the Team Station was changed after Start. Line up, press Start, try again |
| The robot drives the right way at first, then slowly worse as it turns | The heading is not following the robot. Check `YawDegrees` while turning by hand (Step 2). If the warning about the Pigeon is up, the heading is coming from the wheels |
| Pushing away goes the right way, but pushing **left** goes **right** | A minus sign is missing on `getLeftX()` in `RobotContainer`, or a minus sign got into `FieldDirections` for `vy` only. The tests in Section 30.10 catch the second |
| The right stick spins the robot the wrong way | The minus sign on `getRightX()`. Left on the stick must be counterclockwise |
| Driving is backward **only** when the Team Station is red, even after Start | `driverToField` is not flipping, or `awayFromDriver` is not returning 180 for red. Run the tests |
| The robot does not move at all, the wheels do not even turn | Check `DriveWithSticks/DriverSpeeds`. If it is zero while you push, the controller is not reaching the code (Chapter 8's setup), or a stick is inside the deadband. If it is not zero, check `DriveWithSticks/Mode`, and that no other command is holding the drive (`Hold Still` should only run in autonomous) |
| The robot keeps moving slightly when no one touches the controller | A stick is resting outside the deadband. Watch the raw axes in the Driver Station's USB tab; raise `STICK_DEADBAND` a little only if the controller really needs it |
| A small "wiggle" in the wheels while driving fast and spinning | Normal at learner speeds: the steering's PID (Chapter 29) is untuned. Chapter 33 tunes it |
| The robot curves off the line in Step 6, toward the spin | Expected, a little. A lot: check `Drive/DiscreteSpeeds` exists in the log (is `discretize` in `runVelocity`?) |

### Raising the limits

The learner limits are for learners. Once **every** driver on your team has driven for ten minutes without the safety person needing to stop the robot, talk to your mentor about raising them: for example, `TOP_SPEED_METERS_PER_SECOND` to 2.0 and `TOP_TURN_RADIANS_PER_SECOND` to `2.0 * Math.PI`. Change one at a time, drive again with the rules above, and commit each change on its own with a message that says why ("Ch30: Raise top speed to 2.0 m/s after driver practice"). Never above 3.10 meters per second, the robot's free speed: the code would only slow it back down. And remember the room: a 4 meter square at 2 meters per second is two seconds from wall to wall.

---

## 30.10 Tests for Field-Oriented Driving

The floor proved that the robot drives the way a driver expects, today, with this team's habits. The tests prove that the pieces still do what Sections 30.2 to 30.6 said, after somebody "tidies up" a minus sign. Three new test files, one new fake, and one line in each of two old tests.

### A pretend Pigeon

Create `src/test/java/frc/robot/subsystems/drive/FakeGyroIO.java`, next to `FakeModuleIO`:

```java
package frc.robot.subsystems.drive;

/** A pretend Pigeon for tests: always answering, pointing wherever the test says (Chapter 30). */
class FakeGyroIO implements GyroIO {
    // The yaw the pretend Pigeon reports, in degrees. A test changes it to "turn" the robot.
    double yawDegrees = 0.0;

    @Override
    public void updateInputs(GyroIOInputs inputs) {
        inputs.connected = true;
        inputs.yawDegrees = yawDegrees;
    }
}
```

Now fix the two old tests properly. In `MotorCheckTest` and in `DriveTest`'s spin test, replace the `new GyroIO() {}` you added in Section 30.8 with `new FakeGyroIO()`. The motor check does not care about the heading, and the spin test checks the wheels' answer, not the gyro's, so a pretend Pigeon that never turns is fine for both. (With `new GyroIO() {}`, they would pass too, but every loop they would raise the "not answering" warning, and a test should not leave alerts lying around for the next one.)

### The alliance, with no robot at all

Create `src/test/java/frc/robot/util/FieldDirectionsTest.java`. Nothing here needs the HAL: every method it calls is a pure function.

```java
package frc.robot.util;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.first.math.kinematics.ChassisSpeeds;
import edu.wpi.first.wpilibj.DriverStation.Alliance;
import java.util.Optional;
import org.junit.jupiter.api.Test;

/** Section 30.2's flip and Section 30.5's empty box, checked without a robot. */
class FieldDirectionsTest {

    @Test
    void noAllianceYetCountsAsBlue() {
        assertFalse(FieldDirections.isRed(Optional.empty()));
        assertEquals("Unknown", FieldDirections.describe(Optional.empty()));
    }

    @Test
    void redIsRedAndBlueIsNot() {
        assertTrue(FieldDirections.isRed(Optional.of(Alliance.Red)));
        assertFalse(FieldDirections.isRed(Optional.of(Alliance.Blue)));
        assertEquals("Red", FieldDirections.describe(Optional.of(Alliance.Red)));
    }

    @Test
    void onRedAwayAndLeftTurnAroundButSpinDoesNot() {
        ChassisSpeeds field = FieldDirections.driverToField(new ChassisSpeeds(0.5, 0.2, 1.0), true);

        assertEquals(-0.5, field.vxMetersPerSecond, 1e-9);
        assertEquals(-0.2, field.vyMetersPerSecond, 1e-9);
        assertEquals(1.0, field.omegaRadiansPerSecond, 1e-9);
    }

    @Test
    void onBlueNothingChanges() {
        ChassisSpeeds driver = new ChassisSpeeds(0.5, 0.2, 1.0);
        ChassisSpeeds field = FieldDirections.driverToField(driver, false);

        assertEquals(0.5, field.vxMetersPerSecond, 1e-9);
        assertEquals(0.2, field.vyMetersPerSecond, 1e-9);
        assertEquals(1.0, field.omegaRadiansPerSecond, 1e-9);
        assertFalse(field == driver, "a new object, not the caller's own (Section 29.7)");
    }

    @Test
    void awayFromADriverIsZeroOnBlueAndHalfATurnOnRed() {
        assertEquals(0.0, FieldDirections.awayFromDriver(false).getDegrees(), 1e-9);
        assertEquals(180.0, FieldDirections.awayFromDriver(true).getDegrees(), 1e-9);
    }
}
```

- **`Optional.empty()` and `Optional.of(...)`** make the Driver Station's three possible answers out of thin air, which is exactly why `isRed` takes an `Optional` (Section 30.5). No Driver Station, no simulator, no waiting.
- **`onRedAwayAndLeftTurnAroundButSpinDoesNot`** is Section 30.2's table in three asserts. If someone "simplifies" `driverToField` and the spin starts flipping too, or only `vx` flips, this test says which.
- **`assertFalse(field == driver, ...)`** is unusual: it checks that the method made a **new** object. Chapter 13's `==` on objects asks "the very same object?", which is the question here.

### The sticks, with no controller

Create `src/test/java/frc/robot/commands/DriveWithSticksTest.java`. `shapeSticks` is package-private and `static`, so a test in `frc.robot.commands` can call it with any made-up stick readings:

```java
package frc.robot.commands;

import static org.junit.jupiter.api.Assertions.assertEquals;

import edu.wpi.first.math.kinematics.ChassisSpeeds;
import org.junit.jupiter.api.Test;

/** Section 30.6's stick shaping, checked without a controller. */
class DriveWithSticksTest {

    @Test
    void centeredSticksAskForNothing() {
        ChassisSpeeds speeds = DriveWithSticks.shapeSticks(0.0, 0.0, 0.0, false);

        assertEquals(0.0, speeds.vxMetersPerSecond, 1e-9);
        assertEquals(0.0, speeds.vyMetersPerSecond, 1e-9);
        assertEquals(0.0, speeds.omegaRadiansPerSecond, 1e-9);
    }

    @Test
    void aSmallDriftInAnyDirectionIsIgnored() {
        // A diagonal drift of about 0.085: inside the round deadband, so nothing moves.
        ChassisSpeeds speeds = DriveWithSticks.shapeSticks(0.06, 0.06, 0.05, false);

        assertEquals(0.0, speeds.vxMetersPerSecond, 1e-9);
        assertEquals(0.0, speeds.vyMetersPerSecond, 1e-9);
        assertEquals(0.0, speeds.omegaRadiansPerSecond, 1e-9);
    }

    @Test
    void fullStickAwayIsTopSpeedStraightAway() {
        ChassisSpeeds speeds = DriveWithSticks.shapeSticks(1.0, 0.0, 0.0, false);

        assertEquals(DriveWithSticks.TOP_SPEED_METERS_PER_SECOND, speeds.vxMetersPerSecond, 1e-9);
        assertEquals(0.0, speeds.vyMetersPerSecond, 1e-9);
    }

    @Test
    void fullStickIntoACornerIsNoFasterThanFullStickStraight() {
        ChassisSpeeds speeds = DriveWithSticks.shapeSticks(1.0, 1.0, 0.0, false);

        double speed = Math.hypot(speeds.vxMetersPerSecond, speeds.vyMetersPerSecond);
        assertEquals(DriveWithSticks.TOP_SPEED_METERS_PER_SECOND, speed, 1e-9);
        assertEquals(speeds.vxMetersPerSecond, speeds.vyMetersPerSecond, 1e-9);   // still exactly diagonal
    }

    @Test
    void turningKeepsItsSignAndSlowModeSlowsIt() {
        ChassisSpeeds clockwise = DriveWithSticks.shapeSticks(0.0, 0.0, -1.0, false);
        ChassisSpeeds slowCounterclockwise = DriveWithSticks.shapeSticks(0.0, 0.0, 1.0, true);

        assertEquals(-DriveWithSticks.TOP_TURN_RADIANS_PER_SECOND, clockwise.omegaRadiansPerSecond, 1e-9);
        assertEquals(
            DriveWithSticks.TOP_TURN_RADIANS_PER_SECOND * DriveWithSticks.SLOW_MODE_SCALE,
            slowCounterclockwise.omegaRadiansPerSecond,
            1e-9);
    }
}
```

Each test is one sentence from Section 30.6. The corner test is the one most likely to catch a real mistake: delete the `Math.min(..., 1.0)` and a full push into the corner has a length of about 1.41 (the square root of 2). The deadband stretches that to about 1.46, and squaring makes it about 2.13, so the robot goes more than **twice** as fast on the diagonal as straight ahead, and this test fails. The expected numbers are written with the constants, not as `1.0` or `3.14`, so raising the learner limits (Section 30.9) does not break the tests.

### The heading and the field, in `Drive`

Last, three tests in `DriveTest`, next to Chapter 29's spin test. They need two more imports, `edu.wpi.first.math.geometry.Rotation2d` and a static import of `assertTrue`:

```java
    @Test
    void resettingTheHeadingMakesNowTheNewZero() {
        FakeGyroIO gyro = new FakeGyroIO();
        Drive drive = new Drive(gyro, new FakeModuleIO(), new FakeModuleIO(), new FakeModuleIO(), new FakeModuleIO());
        gyro.yawDegrees = 37.0;   // wherever the Pigeon happened to start counting
        drive.periodic();

        drive.resetHeading(Rotation2d.kZero);
        assertEquals(0.0, drive.getHeading().getDegrees(), 1e-9);

        gyro.yawDegrees = 47.0;   // the robot turns 10 degrees counterclockwise
        drive.periodic();
        assertEquals(10.0, drive.getHeading().getDegrees(), 1e-9);
    }

    @Test
    void facingLeftAnAwayRequestSlidesTheRobotToItsRight() {
        FakeGyroIO gyro = new FakeGyroIO();
        gyro.yawDegrees = 90.0;   // facing a blue driver's left, and the heading was never reset
        Drive drive = new Drive(gyro, new ModuleIOSim(), new ModuleIOSim(), new ModuleIOSim(), new ModuleIOSim());
        ChassisSpeeds away = new ChassisSpeeds(0.5, 0.0, 0.0);   // field +x: away from a blue driver

        for (int loop = 0; loop < 50; loop++) {   // one second: read, then drive
            drive.periodic();
            drive.runFieldRelative(away);
        }

        // Section 30.3, Example 2: in its own frame, the robot slides to its right.
        ChassisSpeeds measured = drive.getChassisSpeeds();
        assertEquals(0.0, measured.vxMetersPerSecond, 0.02);
        assertEquals(-0.5, measured.vyMetersPerSecond, 0.03);
    }

    @Test
    void withNoPigeonTheHeadingComesFromTheWheels() {
        Drive drive = new Drive(new GyroIO() {}, new ModuleIOSim(), new ModuleIOSim(), new ModuleIOSim(), new ModuleIOSim());
        ChassisSpeeds spin = new ChassisSpeeds(0.0, 0.0, 1.0);

        for (int loop = 0; loop < 50; loop++) {   // one second of spinning at 1 rad/s
            drive.periodic();
            drive.runVelocity(spin);
        }

        // A little under one radian: the wheels took a moment to steer and speed up.
        double radians = drive.getHeading().getRadians();
        assertTrue(radians > 0.7 && radians < 1.0, "turned about one radian, measured " + radians);
    }
```

- **The first test** is Section 30.4's worked example, 37 and 47, word for word. It uses `FakeModuleIO`, because the wheels do not matter here.
- **The second** is the whole field-oriented chain, through real kinematics and four pretend modules: field speeds in, `fromFieldRelativeSpeeds` with the heading from the pretend Pigeon, `discretize`, the kinematics, steering, and forward kinematics back out. Its answer is Example 2 from Section 30.3. The heading is 90 because the pretend Pigeon says 90 and nobody reset it: the offset starts at zero.
- **The third** has a gyro that never connects (`new GyroIO() {}`, Chapter 25's anonymous class) and checks Section 30.4's backup: after a second at 1 radian per second, the wheels' heading has turned **almost** one radian. Not exactly one, because the pretend wheels needed a moment at the start to steer to their pinwheel and speed up, so the test checks a range. A heading that did not move at all, or went the wrong way, fails.

Run the tests: **31 tests, all green** (Chapter 29's 18, five in `FieldDirectionsTest`, five in `DriveWithSticksTest`, and three more in `DriveTest`).

Then break one on purpose. In `FieldDirections.driverToField`, change `flip * driverSpeeds.vyMetersPerSecond` to just `driverSpeeds.vyMetersPerSecond`: a red driver's "left" would now go to the field's left, which is the driver's **right**. Run the tests. `onRedAwayAndLeftTurnAroundButSpinDoesNot` fails, on `vy`, and nothing else does. That bug would only ever show up on the red alliance, possibly for the first time in a match at an event, and a test on your laptop just caught it. Put it back.

Commit and push:

```bash
git add .
git commit -m "Ch30: Tests for the alliance flip, the stick shaping, and the heading"
git push -u origin field-oriented
```

Open a pull request into `main`. The reviewer checks: the three minus signs in `RobotContainer` are there (Section 30.6's table); the learner limits are the learner limits; `GYRO_CAN_ID` matches the fact sheet; the controls table in `configureBindings` is true; the check on GitHub is green.

---

## 30.11 What You Built

- **A heading for the Mini Swerve**: the Pigeon 2 behind `GyroIO`, read with Chapter 28's signals and debounce, its mount pose kept in the code, and a backup heading from the wheels' forward kinematics whenever it goes quiet, which also gives the simulator a heading for free.
- **A heading the driver can reset**, as an offset in code rather than a write to the Pigeon, so it is instant and replays correctly: "line up, Start, then enable."
- **Field-oriented driving**: field speeds turned into robot speeds by rotating by minus the heading, worked out by hand and then done by `ChassisSpeeds.fromFieldRelativeSpeeds` in `Drive.runFieldRelative`.
- **The red alliance flip**, in `FieldDirections`, with `Optional` handled the careful way: `orElse` with a chosen fallback, a warning when the answer is empty, and the alliance in the log.
- **`DriveWithSticks`**: a round deadband, a squared input curve, learner speed limits, slow mode, and a robot-oriented button, as the drive's default command; and an autonomous routine that holds still.
- **`discretize`** at the top of `runVelocity`, so the robot drives straight while it spins.
- **The Mini Swerve, on the floor**, driven by every member of your team, over Wi-Fi, with its first real-world numbers on the fact sheet, and **31 tests** green on GitHub.

> **What comes next**
>
> The robot knows which way it **faces**. It still has no idea where it **is**. Drive it across the room and back, and the code cannot tell you whether it ended up where it started. In Chapter 31, the wheels and the Pigeon work together, every loop, to keep track of the robot's position on the field: Chapter 14's odometry, grown up into a **pose estimator**, with a field view in AdvantageScope that finally shows the robot moving. And Section 30.4's heading offset becomes part of something bigger: resetting the robot's whole pose.

---

## Chapter Summary

> **What you learned in Chapter 30**
>
> * **Robot-oriented** driving makes the sticks mean the robot's own directions, which turn backward the moment the robot turns around. **Field-oriented** driving makes them mean directions on the field, as the driver sees them, whichever way the robot faces. Nearly every FRC swerve robot drives field-oriented, with a robot-oriented button for emergencies.
> * The FRC field frame keeps its origin at the **blue alliance wall** for both alliances: +x away from the blue wall, +y to a blue driver's left, counterclockwise positive. A **red** driver sees it turned half around, so their "away" and "left" are field **-x** and **-y**; spin does not flip. The alliance can change, so check it every loop.
> * To turn a field velocity into a robot velocity, **rotate it by minus the heading**: `vxRobot = vx cos θ + vy sin θ`, `vyRobot = -vx sin θ + vy cos θ`, omega unchanged. WPILib's `ChassisSpeeds.fromFieldRelativeSpeeds` does exactly this.
> * The **Pigeon 2** integrates its turn rate into a **yaw**, counterclockwise positive, in degrees; integrating means it slowly **drifts**. The heading is the raw yaw plus an **offset** that the driver's reset sets, kept in code so it is instant and replays from the log. If the Pigeon goes quiet, the wheels' forward kinematics carries the heading on.
> * New Java: **`Optional<T>`** is a box that holds one value or is empty, so a method can say "no answer yet" without `null`. Open it with **`orElse`** and a fallback chosen on purpose, ask with `isPresent`/`isEmpty`, transform with `map`, and never call `get()`, which throws `NoSuchElementException: No value present` on an empty box. `==` on two boxes compares the boxes, not what is in them.
> * Sticks become driver speeds through minus signs (controllers read up as negative), a **round deadband** on the left stick's length, a **squared input curve** with `Math.copySign` for spin, and **learner speed limits**.
> * A robot that drives and spins at once drifts toward its spin, because it turns during each 20 millisecond loop. **`ChassisSpeeds.discretize`** plans for that turn and cancels most of the drift; it goes at the top of `runVelocity`.

---

## Exercises

### Practice

**1. Field to robot, by hand.** For each row, work out the robot-frame `vx` and `vy` with the formulas from Section 30.3. Then write one test (in a scratch test class, or added to `SwerveMathTest`) that checks all four with `ChassisSpeeds.fromFieldRelativeSpeeds`. Where did your hand math and WPILib disagree, and which one was wrong?

| Heading θ | Field `vx` | Field `vy` |
|---|---|---|
| 180° | 0.0 | 0.5 |
| -90° | 0.5 | 0.0 |
| 45° | 0.5 | 0.0 |
| 135° | -0.3 | 0.3 |

**2. Predict the box.** Write down what each line prints, then run it in a scratch file:

```java
Optional<Integer> some = Optional.of(4);
Optional<Integer> none = Optional.empty();
System.out.println(some.orElse(0) + none.orElse(0));
System.out.println(some.map(n -> n * 10).orElse(-1));
System.out.println(none.map(n -> n * 10).orElse(-1));
System.out.println(some.isEmpty() || none.isEmpty());
System.out.println(some.equals(Optional.of(4)));
System.out.println(none.map(n -> n * 10).isPresent());
```

Then add a last line, `System.out.println(none.get());`, and read the stack trace from the top, the Chapter 10 way. What is the exception's type, its message, and the first line that is your code?

**3. Write a method that might not have an answer.** Write `static Optional<Integer> firstTooFast(double[] wheelSpeeds, double limit)`: it returns the **index** of the first wheel whose speed (ignore the sign: `Math.abs`) is over `limit`, or an empty `Optional` if none is. Test it on `{1.0, -3.5, 2.0, 4.0}` with a limit of 3.1 (it should say 1), and on `{1.0, 1.0, 1.0, 1.0}` (empty). Then use it in one line that prints either "Wheel 1 is too fast" or "All wheels OK", with `map` and `orElse` and no `if`.

**4. Take out `discretize`.** On a practice branch, comment out the `discretize` line in `Drive.runVelocity` and send `speeds` straight to the kinematics instead. Repeat Section 30.9's Step 6 (drive the 3 meter tape line while spinning at half stick) three times, and compare the sideways miss with the numbers you wrote down with `discretize` in. Then, still on the practice branch, put `discretize` back with `4 * DriveConstants.LOOP_SECONDS` instead, and try again. Which was straightest on your robot? Write the three averages in `reflections.md`, put the code back as it was, and delete the branch. (If the bigger number really was better on your robot, tell your mentor: it is a real tuning choice, and it belongs in its own commit, with the measurements in the message.)

**5. Lock the wheels.** Defensive robots sometimes point all four wheels at the robot's center, in an X, so they are hard to push. Add a `Drive` method `lockWheels()` that calls each module's `runSetpoint` with a speed of zero and an angle pointing along the line from the robot's center to that module (hint: `DriveConstants.FRONT_LEFT.location().getAngle()` is that angle for the front left; the modules array and the constants are both in the book's order). Wrap it in a command, `run(this::lockWheels).withName("Lock Wheels")`, and bind it to **X** in teleop, `whileTrue`. Try it on blocks first. Then on the floor, at learner speed, have a teammate gently push the robot, locked and unlocked. Which is harder to push, and why?

**6. Snap to a heading.** While the driver holds the **Y** button in teleop, the robot should turn to face straight away from the driver (heading 0 on blue) while the left stick still drives. Write a second command, `DriveFacingAway`, that copies `DriveWithSticks`'s left-stick code, but gets omega from a `PIDController` (Chapter 15) on the heading in radians, with `enableContinuousInput(-Math.PI, Math.PI)` (Section 29.4), instead of the right stick. Start with kP 3.0, and clamp omega to `TOP_TURN_RADIANS_PER_SECOND`. Remember the red flip: the target is `FieldDirections.awayFromDriver(...)`, not always 0. This is the seed of Chapter 34's auto-align.

### Build (Mini Swerve)

Give the robot a heading, drive it field-oriented, and take it off its blocks.

1. On branch `field-oriented`, add `STICK_DEADBAND`, the Pigeon constants, and `LOOP_SECONDS`; move `applyWithRetries` into `PhoenixUtil`; build, and check that Chapter 29's 18 tests still pass (Section 30.8, Steps 1 and 2).
2. Write `GyroIO` and `GyroIOPigeon2`, then update `Drive` with the heading, its reset, the backup from the wheels, `discretize`, `runFieldRelative`, and `holdStill` (Steps 3 and 4).
3. Write `FieldDirections` and `DriveWithSticks`, and update `RobotContainer` (Steps 5 to 7).
4. Simulate: robot-oriented, then field-oriented, in AdvantageScope's Swerve tab with `Drive/Heading` as its rotation; switch the simulated alliance and see the flip; graph `RequestedSpeeds` against `DiscreteSpeeds` (Step 8). Commit.
5. Write `FakeGyroIO`, `FieldDirectionsTest`, `DriveWithSticksTest`, and the three new `DriveTest` tests: **31 tests, all green**. Break the red flip on purpose, watch the right test fail, and fix it (Section 30.10).
6. On the robot: set up wireless with your mentor; do the Pigeon check, including the wrong-ID drill; then the field-oriented check on blocks; then the Start habit with both Team Stations (Section 30.9, Steps 1 to 4).
7. On the floor, with the driving rules: the first drive, the straight-while-spinning tape line, and the carpet measurements. Write every number on the fact sheet (Steps 5 to 7).
8. Push, open the pull request, have a teammate review it against Section 30.10's checklist, wait for green, and merge.

When every member of your team has driven the square while spinning, the controller has "Line up. Start. Then enable." taped to it, and GitHub shows 31 green tests, the Mini Swerve is ready for Chapter 31.

> **Checkpoint**
>
> Stuck, or did the build stop working and you cannot find why? Ask your mentor for the **Chapter 30 checkpoint**: a known-good copy of the project at the end of this chapter. Do not copy it over your work. Compare it with yours, file by file (in VS Code, right-click a file and choose **Select for Compare**, then right-click yours and choose **Compare with Selected**), find the difference, and fix your own code. Then commit as usual.

### Reflect

Answer in 2 to 3 sentences each, and add your answers to `reflections.md`:

1. A teammate says, "Field-oriented driving is just robot-oriented driving with the robot always facing away from you." What is right about that, and what is wrong with it?
2. Why does the FRC field frame keep its origin in the blue corner even for red robots, when that makes the red drivers' controls need a flip? What would get harder if the origin moved with your alliance?
3. Spinning does not flip for the red alliance, but moving does. Explain why, in terms of what a red driver and a blue driver see when they look down at the same robot.
4. The heading reset changes an offset in the code instead of calling the Pigeon's `setYaw`. Give two reasons, and say which chapter's idea each one comes from.
5. `DriverStation.getAlliance()` returns an `Optional<Alliance>`. Why is that better than returning an `Alliance` that might be `null`? And why does the book's code use `orElse(Alliance.Blue)` together with a warning, instead of `orElse` alone?
6. In Section 30.9, Step 4, changing the Team Station after pressing Start made the controls backward. Would the same thing happen at an event, where the FMS sets the station? Why does "Line up, Start, then enable" fix it in your shop?
7. Section 30.7 says a robot spinning counterclockwise drifts to the left of its line, and `discretize` answers with a small push to the robot's right. Explain the drift in your own words, using one 20 millisecond loop, and say why it gets worse the faster the robot spins.

If any answer feels shaky, re-read Sections 30.2 to 30.5 and 30.7.

### Git

On the `field-oriented` branch from Section 30.8, one commit per idea:

```bash
git add .
git commit -m "Ch30: Move applyWithRetries into PhoenixUtil"
git add .
git commit -m "Ch30: Pigeon 2 heading, field-oriented DriveWithSticks, and the red alliance flip"
git add .
git commit -m "Ch30: Tests for the alliance flip, the stick shaping, and the heading"
git push -u origin field-oriented
```

The first commit is a pure **refactor**: it moves code and changes nothing the robot does. Making it a commit of its own means the reviewer can check "nothing changed" quickly (all 18 old tests pass, and `git show` shows a method moving), and then read the real changes in the second commit without the move in the way. If you already made one big commit in Section 30.8, that is fine for this chapter; try the split next time something needs moving before it can be reused.

### Collab: Driver Tryouts

Every FRC team eventually has to pick a driver. Run a small version of that now, in your Mini Swerve team, with the driving rules from Section 30.9.

1. **Set a course.** Four cones in a 3 meter square, and a fifth in the middle. The course: start at one corner, facing away from the driver; visit all four corners counterclockwise **while keeping the robot's front pointed at the middle cone the whole time**; finish back at the start.
2. **Everyone drives it three times**, field-oriented, at learner speed. A teammate times each run with a phone, and another counts touches (any cone the robot touches adds 2 seconds). Then everyone drives it once robot-oriented (holding the left bumper the whole way).
3. **Write the results in `docs/driver-tryouts.md`**, as a table: name, three field-oriented times, the robot-oriented time, touches. Each driver adds their own row on their own branch, and opens a pull request.

Every row goes at the end of the same table, so after the first pull request is merged, the others will conflict, the same kind of conflict as Chapter 29's Collab. Resolve each one keeping **all** the rows. Then, as a team, read the table and discuss: who was fastest? Who was most consistent? How much slower was robot-oriented, on average? Write the team's answers to those three questions under the table. (Picking the actual competition driver is a bigger decision, with more practice than this. But this is how it starts: with numbers, not opinions.)

### Explore

- Read WPILib's **Coordinate System** page all the way through, including the part on the two ways to choose a field origin. Find the code example that flips the driver's controls for red. How does it differ from `FieldDirections.driverToField`? Do they give the same answer?
- Open AdvantageKit's **TalonFX Swerve** template and find `DriveCommands.joystickDrive`. Find its deadband, its squaring, and its red flip. Section 30.6's callout says the template flips by adding 180 degrees to the heading. Find that line. Then find something it does that `DriveWithSticks` does not, and something `DriveWithSticks` does that it does not.
- CTRE's own swerve library, the one Tuner X's swerve generator writes for you, has a "field-centric" request with an option called **operator perspective**. Read about it in CTRE's swerve documentation, and explain how it solves the same problem as `FieldDirections`.
- Watch a match video of a top FRC team's swerve robot, ideally one filmed from behind a driver station. Find a moment where the robot is spinning while it drives in a straight line. Then find a moment where the driver seems to use robot-oriented control (a short, precise move toward a game piece, often with a camera feed). How can you tell?

---

> **Additional Resources**
>
> * **WPILib Coordinate System**: [docs.wpilib.org](https://docs.wpilib.org/en/stable/docs/software/basic-programming/coordinate-system.html) the field frame, the two ways to choose its origin, joystick axes, and flipping the driver's controls for red
> * **WPILib Introduction to Kinematics and the ChassisSpeeds Class**: [docs.wpilib.org](https://docs.wpilib.org/en/stable/docs/software/kinematics-and-odometry/intro-and-chassis-speeds.html) creating robot speeds from field-relative speeds with `fromFieldRelativeSpeeds`
> * **CTRE Pigeon 2 hardware reference**: [v6.docs.ctr-electronics.com](https://v6.docs.ctr-electronics.com/en/stable/docs/hardware-reference/pigeon2/index.html) mounting, the mount calibration, and what the Pigeon's status light means
> * **WPILib Programming your Radio**: [docs.wpilib.org](https://docs.wpilib.org/en/stable/docs/zero-to-robot/step-3/radio-programming.html) setting up the robot radio and a practice access point for driving without a cable
> * **AdvantageKit TalonFX Swerve template**: [docs.advantagekit.org](https://docs.advantagekit.org/getting-started/template-projects/talonfx-swerve-template) the swerve code this book's `Drive` and `DriveWithSticks` grow toward, including its own field-oriented driving command
> * **Optional (Java 17 API)**: [docs.oracle.com](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/util/Optional.html) every method of `Optional`, and the note on using it mainly as a return type

---

*Next up, Chapter 31: Swerve Odometry and Pose Estimation. The wheels and the Pigeon work together to track where the Mini Swerve is on the field, and AdvantageScope finally shows it driving across a map.*

# Chapter 32: Path Following with PathPlanner

In Chapter 31, the Mini Swerve learned where it is. You drove it across the room, and a little robot on a map drove along with it, and when you brought the real one home, the map said it was home too, give or take a few centimeters.

So far, though, a person has always been holding the sticks. The first part of every FRC match is **autonomous**, where nobody is allowed to touch them. For 15 to 20 seconds, depending on the year's game, the robot is on its own.

You have written autonomous code before. The Explorer's obstacle course was a list of steps: drive this far, turn this much, follow that line. Every step was a command you wrote, and every distance was a number you typed. That works for a course with four legs and square corners. Now picture a real field, with things to drive around, a route that curves, and a robot that can turn its body while it moves in any direction. Typing that as a list of distances would take all season, and changing it at an event would take all night.

This chapter does it the way most FRC teams do. You will **draw** the route on a picture of the field, in a free app called **PathPlanner**, and the robot will drive the drawing. PathPlanner is free and open source, and FRC teams all over the world use it.

By the end of this chapter, your team will have:

- a hand-worked **motion plan**: where the robot should be, and how fast it should be going, at every moment of a two meter drive,
- PathPlanner installed, and told the truth about your robot's size, mass, and gears,
- three paths and two autos, drawn on the 2026 field and saved in your repository like code,
- the drive connected to PathPlanner in one method, with the book's first real `try` and `catch` on a robot,
- an autonomous menu on the dashboard, with a safe choice at the top,
- a robot that drives out along a curve, turning as it goes, waits, and comes home to its tape mark by itself,
- and forty-four green tests, two of which drive a whole auto in the simulator in a second or so.

On the Java side, you will catch a **checked exception** for real, handle two exception types in one `catch`, and hand your own methods to somebody else's library, so that it can call **you**.

> **Read this before anyone enables**
>
> In this chapter, the robot decides where to go. Section 32.9 has the rules for that, on top of Chapter 30's driving rules. Until your team reaches that section, every path runs in the simulator only.

> **How to split this chapter**
>
> Four meetings.
>
> | Meeting | Sections | Where | Ends with |
> |---|---|---|---|
> | 1 | 32.1 to 32.4 | Anywhere: hand math and Java, no robot | Your worked examples in `reflections.md` |
> | 2 | 32.5 and 32.6 | Laptop, in the PathPlanner app | Three paths and two autos, committed |
> | 3 | 32.7, 32.8, and 32.10 | Laptop, in the simulator | A simulated robot that drives them, and the tests |
> | 4 | 32.9 | The robot, on blocks and then on the floor | A robot that comes home by itself, three times in a row |

---

## 32.1 From "Go There" to "Be Here, Now"

Chapter 31's Practice 6 asked you to write a command that drives the robot home. Two PID controllers looked at the pose, one for x and one for y, and each asked for a speed toward the tape mark. If you did it, you saw it work. (If you skipped it, read it again now. This section is about what it cannot do.)

That command only knew one thing: **where to end up**. So it had some habits you would not want in a match:

- **It starts with a jerk.** The error is biggest at the start, so the very first request is the biggest one. The wheels slip, and every slip is a lie the pose keeps (Section 31.2).
- **It ends slowly.** As the error shrinks, so does the speed. The last few centimeters take forever.
- **It only knows straight lines.** If there is something between the robot and the mark, it drives into it.
- **Nobody can say how long it takes.** In a 15 second autonomous, that matters.

All four have the same cause. PID is good at **closing a gap**, and you gave it one enormous gap.

Now imagine a friend walking just ahead of the robot, at exactly the pace you want, along exactly the route you want. The robot's whole job is to stay on your friend's heels. The gap is never more than a few centimeters. There is no jerk, because your friend starts off gently. There is no crawl at the end, because your friend slows down on time. The route can curve around anything. And you know how long it takes, because you know how your friend walks.

That friend is a **trajectory**. Making one up is **planning**, the second box from Section 31.1, and following it is **control**, the third.

### Path and trajectory

People often use these words as if they meant the same thing. This chapter needs both:

| Word | What it says | Everyday version |
|---|---|---|
| **Path** | Where to go: a line on the field | A line drawn on a map |
| **Trajectory** | Where to be, and how fast, **at each moment** | A train timetable |

A path has no clock. The same path can be driven in three seconds or in thirty. A trajectory adds the clock. You will draw paths, and PathPlanner will turn each one into a trajectory, using what it knows about your robot.

> **Check yourself**
>
> A teammate says, "Our path is four meters long, so it takes four seconds." What do you need to know before you can agree? (Answer at the end of this section.)

### The idea to keep

Fifty times a second, a robot following a trajectory asks one question: **where should I be right now?** Then it compares that with its pose, and closes the small gap. Chapter 14 promised this loop, Chapter 15 gave you the controllers for it, and Chapter 31 gave you the pose. This chapter puts them together.

*Answer to the check:* how fast the robot is allowed to go, and how quickly it can speed up and slow down. Even at a top speed of 1 meter per second, four meters take longer than four seconds, because the robot has to get up to speed first and stop at the end. How much longer is the next section.

---

## 32.2 A Motion Plan by Hand

Before you let an app do this, do it once yourself. The simplest path there is: from the tape mark, 2 meters straight away from the driver. On the field, that is from (8.0, 4.0) to (10.0, 4.0).

You choose two limits, called **constraints**:

- a top speed: **1.0 meter per second** (Chapter 30's learner speed),
- a top **acceleration**: **1.0 meter per second, per second**. Every second, the robot may get faster (or slower) by at most 1.0 meter per second.

The robot starts still, and must end still. The quickest plan inside those limits has three parts: speed up as hard as allowed, cruise at the top speed, slow down as hard as allowed.

**Speeding up.** From 0 to 1.0 m/s, gaining 1.0 m/s every second, takes **1.0 second**. How far does the robot get in that time? Its speed went steadily from 0 to 1.0, so its average speed was 0.5, and 0.5 meters per second for 1 second is **0.5 meters**.

**Slowing down.** The same thing backward: **1.0 second** and **0.5 meters**.

**Cruising.** The whole trip is 2.0 meters, and the two ends used up 1.0. The middle 1.0 meter at 1.0 m/s takes **1.0 second**.

Total: **3.0 seconds** for 2 meters. If you draw the speed against the time, it goes up a ramp, along a flat top, and down a ramp:

```
speed (m/s)
 1.0 |       ____________
     |      /            \
 0.5 |     /              \
     |    /                \
 0.0 |___/                  \___
     0        1        2        3    time (s)
```

That shape is a **trapezoid**, and this is called a **trapezoid profile**. You will meet it again on elevators and arms in Chapter 35.

Now the timetable. At any time, you can say where the robot should be and how fast it should be going:

| Time (s) | Speed (m/s) | How far along (m) | x on the field |
|---|---|---|---|
| 0.0 | 0.0 | 0.000 | 8.000 |
| 0.5 | 0.5 | 0.125 | 8.125 |
| 1.0 | 1.0 | 0.500 | 8.500 |
| 1.5 | 1.0 | 1.000 | 9.000 |
| 2.0 | 1.0 | 1.500 | 9.500 |
| 2.5 | 0.5 | 1.875 | 9.875 |
| 3.0 | 0.0 | 2.000 | 10.000 |

Check the row at 0.5 seconds: the speed has gone from 0 to 0.5, so the average so far is 0.25, and 0.25 × 0.5 seconds = 0.125 meters. That table **is** a trajectory. PathPlanner makes the same thing, with many more rows and for paths that bend. One of your tests in Section 32.10 checks that its answer for this path is the 3 seconds you just worked out.

> **Check yourself**
>
> The same limits, but the path is only 0.5 meters long. Does the robot ever reach 1.0 meter per second? What does the drawing look like now? (Answer at the end of this section.)

### Around a bend

A straight line needs two points. For a curve, PathPlanner uses a **Bézier curve**, the same kind of curve drawing programs use. Every point you place, called a **waypoint**, gets a handle sticking out of it, called a **control point**. The path leaves the waypoint in the direction of the handle, and the longer the handle, the longer the path keeps going that way before it starts to bend. Nobody computes these by hand. You drag the handles until the line looks right.

Bends cost speed. To go around a curve, the floor has to push the robot sideways, through the tires, and tires can only push so hard before they slip. So for each piece of the path, PathPlanner works out how fast your robot could take it, with its mass, its motors, and its tires, and lowers the plan where the bend is too tight. This is why the app will ask you so many questions about the robot in Section 32.5.

### Two directions at once

Here is the thing that confuses nearly everybody, so take it slowly. On a tank robot, the way it **moves** and the way it **faces** are the same. On a swerve robot, they are two separate choices. Every path you draw needs both:

| Question | What this book calls it | What PathPlanner calls it |
|---|---|---|
| Which way is the robot **moving** along the path? | direction of travel | **Heading** (on a waypoint) |
| Which way is the robot's front **facing**? | heading | **Rotation** (on the start, on the end, and on rotation targets) |

Read that table twice. The app uses the word "heading" for what this book calls the direction of travel, and "rotation" for what this book has called the heading since Chapter 14. Neither is wrong. They come from different people. Whenever you type an angle into PathPlanner, ask yourself out loud: "Moving, or facing?"

Both angles use the field's directions, as always: 0 is away from the blue wall, 90 is to the blue driver's left, and counterclockwise is positive.

*Answer to the check:* no. Speeding up to 1.0 m/s takes 0.5 meters by itself, and the robot also has to stop. So it speeds up for the first half, 0.25 meters, and slows down for the second. The flat top is gone, and the trapezoid becomes a triangle. It peaks at about 0.71 m/s, and the trip takes about 1.4 seconds. (If you want to check: at an acceleration of 1.0, the speed after a distance d is the square root of 2 × d, and the square root of 0.5 is 0.71.)

---

## 32.3 Staying on the Plan

The plan says where to be. The robot is never quite there: a wheel slips, the battery sags, the carpet drags a little on one side. So there are two parts to following a trajectory, and you know both of them.

**Feedforward: do what the plan says.** The plan already knows the speed for this moment. Ask for it. If the world were perfect, this would be enough. You met the idea in Chapter 16, one level further down: there, feedforward turned a speed into volts. Here, the plan hands over the speed itself.

**Feedback: fix what is left.** Compare the pose with the plan, and add a little speed toward where the robot should be. That is PID, from Chapter 15, and there are three of them: one for x, one for y, one for the heading.

```
x speed    = plan's x speed    + kP * (plan's x - robot's x)
y speed    = plan's y speed    + kP * (plan's y - robot's y)
turn speed = plan's turn speed + kP * (plan's heading - robot's heading)
```

All of it is in field directions. Then Chapter 30's rotation turns the result into robot speeds, and Chapter 29's kinematics turns those into four wheels. PathPlanner has this whole recipe in one class, `PPHolonomicDriveController`. (**Holonomic** is the engineer's word for a robot that can move in any direction without turning first.) The book starts it with two gains, both 5.0 and both P only:

- **position**: 5.0 meters per second, for every meter of error,
- **rotation**: 5.0 radians per second, for every radian of error.

### Three worked examples

**Example 1: running late.** At this moment, the plan says x = 9.00, moving at 1.0 m/s. The robot is at x = 8.95, which is 5 centimeters behind.

```
x speed = 1.0 + 5.0 * (9.00 - 8.95)
        = 1.0 + 0.25
        = 1.25 m/s
```

Go 1.25 for now, a bit faster than the plan, and catch up.

**Example 2: off to the side.** The plan says (9.00, 4.00), moving at 1.0 m/s in x. The robot is at (9.00, 4.10): on time, but 10 centimeters too far to the left.

```
x speed = 1.0 + 5.0 * 0.00            = 1.0 m/s
y speed = 0.0 + 5.0 * (4.00 - 4.10)   = -0.5 m/s
```

Keep moving along the path, and slide right while you do. A tank robot would have to steer back toward the line, which is what your cascade did in Chapter 15's Practice 5. A swerve robot just goes there.

**Example 3: facing wrong.** The plan says to face 0 degrees and not to turn. The robot faces 10 degrees, which is 0.175 radians.

```
turn speed = 0.0 + 5.0 * (0 - 0.175) = -0.87 rad/s
```

Turn clockwise, at about 50 degrees per second, and less and less as the error shrinks.

> **Check yourself**
>
> Suppose you leave out the feedforward, and use only the P part. The plan moves at a steady 1.0 m/s. How far behind the plan does the robot settle? (Hint: how big must the error be, for the P part alone to ask for 1.0 m/s? Answer at the end of this section.)

### The limits do not limit everything

One more piece of arithmetic, and it is the most important one in this chapter. Suppose the plan says (8.0, 4.0), but the robot **believes** it is at (8.0, 4.5), half a meter away.

```
y speed = 0.0 + 5.0 * (4.0 - 4.5) = -2.5 m/s
```

Two and a half meters per second. You told PathPlanner that the top speed was 1.0. But that limit was for the **plan**. The feedback is added on top of it, and it has no limit of its own except what the wheels can do. If the robot believes it is far from its path, it will rush there.

And if nobody ever told the robot where it is, it believes it is at (0, 0), in the blue corner, almost nine meters from the tape mark. It would try to cover those nine meters at full speed.

> **The robot has to know where it starts**
>
> This is the one mistake in this chapter that can hurt somebody. The protection is simple, and you will build it in: every auto begins by setting the pose to the start of its first path (PathPlanner calls it **Reset Odometry**), and the robot is placed on that spot, facing the right way, before anyone enables. If the pose is right at the start, the error is small all the way, and the correction stays small too.

### Should we not measure the drive first?

Chapter 30 warned you that your drive's feedforward comes from a data sheet, and that Chapter 33 will measure the real one. A competition team would probably measure first. This book draws the paths first, because at learner speeds the feedback easily covers for a feedforward that is a little off, and because following a path gives you a reason to care about those numbers. Your data sheet kV from Chapter 29 ignores friction, so the real robot will lag a little behind the plan, and P will push it along. When you have measured gains in Chapter 33, come back, run the same path, and compare the error. It should shrink without touching a single number from this chapter.

*Answer to the check:* the P part has to supply the whole 1.0 m/s, and 5.0 × error = 1.0 gives an error of **0.2 meters**. The robot would follow the plan 20 centimeters behind, all the way. That is why the feedforward matters: it does the work, and the feedback only fixes the leftovers.

---

## 32.4 New Java: Catching for Real, and Handing Over Your Methods

Two pieces of Java make the next sections readable. You have seen both. Now you will use them on a robot.

### A checked exception you cannot ignore

PathPlanner's app saves what it knows about your robot in a file, and this method reads it:

```java
public static RobotConfig fromGUISettings() throws IOException, ParseException
```

Chapter 27 told you this one was coming. `throws` lists two **checked** exceptions: `IOException`, if the file cannot be read, and `ParseException`, if it can be read but what is inside makes no sense. Call the method without a plan for them, and the compiler stops you, with the same words you saw in Section 27.10:

```
error: unreported exception IOException; must be caught or declared to be thrown
```

So, a `try`. Now go through Chapter 27's rules and decide what belongs in the `catch`:

1. **Can you handle it?** Yes. A robot without its paths can still sit still in autonomous, and then play the rest of the match with a driver. That is far better than a robot whose program crashed at startup.
2. **Do not hide it.** Send a message to the Driver Station, and turn on an alert on the dashboard, so a person finds out before the match and not during it.
3. **Catch it close to where it happens.** Only the one call that reads the file goes inside the `try`.
4. **Let bugs crash.** Name only these two exceptions. If something else goes wrong in there, it is a mistake to fix, not a problem to live with.
5. **Make the fallback safe.** No paths on the menu. Only "Sit Still."

Both problems get the same answer, so writing two `catch` blocks with the same lines in them would be silly. Java lets one `catch` name several types, with a `|` between them. It is called a **multi-catch**:

```java
RobotConfig robotConfig;
try {
    robotConfig = RobotConfig.fromGUISettings();
} catch (IOException | ParseException e) {
    DriverStation.reportError("PathPlanner settings did not load: " + e, false);
    settingsAlert.set(true);
    return false;
}
```

Read it aloud: "If either of these goes wrong, call it `e`, report it, and give up on paths."

Two details are worth stopping for.

**Why is `robotConfig` declared before the `try`?** Because of **scope** (Chapter 15). A variable declared inside a pair of braces is gone at the closing brace, and the rest of the method needs this one.

**Why must the `catch` end with `return false`?** Take it out, and the compiler complains further down, at the first line that uses the variable:

```
error: variable robotConfig might not have been initialized
```

It is right. If the `try` failed, `robotConfig` never got a value, and without the `return`, the code would carry on as if it had. The compiler follows both routes through your method, the good one and the bad one, and asks whether every variable is ready on both.

> **Broad catches are a trap**
>
> You might be tempted to write `catch (Exception e)`. It compiles, and it is shorter. It also catches every bug in the block, now and forever, and reports each of them as "settings did not load." Say what you expect, and let surprises be loud. (Java even refuses `catch (IOException | Exception e)`, because an `IOException` already **is** an `Exception`, so naming both is pointless: `Alternatives in a multi-catch statement cannot be related by subclassing`.)

### The other choice: pass it on

"Must be caught **or declared to be thrown**." The second half of that message is for methods that cannot do anything sensible about the problem. They say so in their own first line, and the exception becomes their caller's business:

```java
@Test
void theSettingsFileAgreesWithDriveConstants() throws IOException, ParseException {
    RobotConfig config = RobotConfig.fromGUISettings();
```

In a **test**, that is exactly right. If the settings file is missing, the test should fail, loudly, with the exception as the reason. The same exception, two different answers: on the robot, a person is waiting for it to move, so handle it. In a test, a person is waiting to be told what is wrong, so let it fly.

### Handing your methods to a library

PathPlanner has never heard of your `Drive` class. Its authors wrote it before your repository existed. So how can it ask your robot where it is?

You tell it whom to ask. Its `AutoBuilder.configure(...)` method takes **methods** as arguments, and you hand it four of yours with Chapter 19's method references:

| What PathPlanner needs | The type it asks for | What you hand over |
|---|---|---|
| "Where is the robot?" | `Supplier<Pose2d>` | `drive::getPose` |
| "The robot is **here** now." | `Consumer<Pose2d>` | `drive::resetPose` |
| "How fast is it moving?" | `Supplier<ChassisSpeeds>` | `drive::getChassisSpeeds` |
| "Move like this." | `Consumer<ChassisSpeeds>` | `drive::runPathVelocity` |

And a fifth, `BooleanSupplier`: "Are we red?" is `FieldDirections::isRed`, from Chapter 30.

A `Supplier<T>` you know: it takes nothing and gives back a `T`. A **`Consumer<T>`** is its mirror image: it takes a `T` and gives nothing back. A `Consumer<Pose2d>` is a box with room for any method that accepts one `Pose2d` and returns `void`, and `resetPose` fits. (Chapter 24 read `Consumer<Voltage>` the same way, for SysId.)

Look at what is **not** in that table: parentheses. `drive.getPose()` would call the method now, once, and hand over a pose that is out of date 20 milliseconds later. `drive::getPose` hands over the method itself, and PathPlanner calls it whenever it wants a fresh answer.

A method you give to somebody else, for them to call later, is a **callback**. It turns the usual direction around. Most of the time, your code calls the library. Here, the library calls your code. WPILib has done that to you since Chapter 5, when it called `robotPeriodic()` fifty times a second. The new part is that **you** choose which methods, and the types make sure that they fit.

> **A small one: a list into an array**
>
> PathPlanner hands over the points of a path as a `List<Pose2d>`, and AdvantageKit's logger wants an array, `Pose2d[]`. A list can copy itself into an array with `toArray`, but because of how generics work, you have to show it what kind of array you mean. The usual way is to give it an empty one: `poses.toArray(new Pose2d[0])`. Read it as "make me an array of these, of this kind."

> **Check yourself**
>
> A teammate writes `drive.getChassisSpeeds()` instead of `drive::getChassisSpeeds` in that call. Does it compile? What is the compiler's complaint, in your own words? (Answer below.)

*Answer:* it does not compile. PathPlanner asks for something that can supply `ChassisSpeeds` again and again, and the teammate gave it one `ChassisSpeeds`. A single answer is not a method that gives answers. That is lucky: if it had compiled, the robot would have believed it was standing still for the whole path.

---

## 32.5 Meet PathPlanner

PathPlanner comes in two halves:

- **The app**, on your laptop, where you draw.
- **The library**, called **PathPlannerLib**, in your robot code, which reads the drawings and drives them.

They meet in a folder of your project, `src/main/deploy/pathplanner`. The app writes files there, and the library reads them. Anything in the `deploy` folder is copied onto the roboRIO along with your program.

Start a branch:

```bash
git checkout main
git pull
git checkout -b path-following
```

### Step 1: The library

You added Phoenix 6 this way in Chapter 28. In VS Code's Command Palette, choose **WPILib: Manage Vendor Libraries**, then **Install new libraries (online)**, and paste:

```
https://3015rangerrobotics.github.io/pathplannerlib/PathplannerLib.json
```

Say yes to the build. A new file appears in `vendordeps/`. Open it and look at the `version` near the top. It must start with **2026**, to match your WPILib. The book was written with 2026.1.2. That web address always points at the newest version, so if yours says 2027, ask your mentor before you go on.

Commit:

```bash
git add .
git commit -m "Ch32: Add PathPlannerLib"
```

### Step 2: The app

On Windows, install **FRC PathPlanner** from the Microsoft Store. It then keeps itself up to date. On a Mac or Linux, or if your school blocks the store, download it from the project's [releases page](https://github.com/mjansen4857/pathplanner/releases). Use a 2026 version here too.

Open it, click **Open Robot Project**, and choose your project's **root** folder: the one with `build.gradle` in it. You get a project browser, with **Paths** on the left and **Autos** on the right. If the app was used before, it opens the last project by itself. Then use the menu at the top left: next to the project's name is a button to open a different one.

The app never likes an empty list, so if your project has no paths yet, you will find one called **Example Path**. You do not need it. Leave it until you have drawn your own first path in Section 32.6, and then delete it.

> **If a button has moved**
>
> PathPlanner gets updates during the season, and a label in the app may not match this book word for word. The ideas and the numbers stay the same. When in doubt, the [PathPlanner documentation](https://pathplanner.dev/home.html) shows the current version.

### Step 3: Tell it the truth about your robot

Open the menu at the top left, and choose **Settings**. The **Robot Config** tab is a form about your robot. Most of the answers are already in your code or on your fact sheet.

| Setting | Mini Swerve | Where it comes from |
|---|---|---|
| Robot Mass (KG) | **weigh yours** (example: 15.0) | A scale, with the battery and bumpers on |
| Robot MOI (KG\*M²) | **work it out** (example: 0.625) | The formula below |
| Bumper Width, Bumper Length (M) | **measure yours** (example: 0.5) | A tape measure, outside edge to outside edge |
| Wheel Radius (M) | 0.0254, or half of your measured diameter | `WHEEL_DIAMETER_METERS` / 2 (Section 31.7) |
| Drive Gearing | 5.143 | `DRIVE_GEAR_RATIO` (Section 29.3) |
| True Max Drive Speed (M/S) | 2.64 | 85% of the free speed, for now |
| Wheel COF | 1.2 | PathPlanner's usual starting value |
| Drive Motor | Kraken X60 | Fact sheet |
| Drive Current Limit (A) | 80 | `DRIVE_STATOR_LIMIT_AMPS` (Section 28.6) |
| Module Offsets | 0.197 and -0.197 | `WHEELBASE_METERS` / 2 and `TRACKWIDTH_METERS` / 2 |

A few of these need a word.

**Mass and MOI.** The mass says how hard the robot is to push. The **moment of inertia**, MOI, says how hard it is to **spin**. Two robots can weigh the same, and the one with its weight far from the middle is harder to turn, the way a long pole is harder to twirl than a short one. Until Chapter 39 measures it properly, estimate it as if the robot were a solid, even box:

```
MOI = mass * (length * length + width * width) / 12
```

For the example robot, 15.0 kilograms and half a meter on each side:

```
MOI = 15.0 * (0.25 + 0.25) / 12 = 0.625
```

Those are **example** numbers. Weigh your robot. A robot config with somebody else's mass in it will plan for somebody else's robot. (An easy way: a person stands on a bathroom scale with the robot, then without it. Subtract.)

**True max speed.** Chapter 29 worked out a free speed of 3.10 m/s, the speed of a motor pushing nothing. A real robot never gets there. PathPlanner wants the speed a real, loaded robot can hold, and its documentation asks you to measure it. Until you can, it suggests about 85% of the free speed: 0.85 × 3.10 = 2.64. Your paths will stay far below it.

**COF** is the **coefficient of friction**: how well the tires grip. 1.0 means the tires can push sideways as hard as the robot weighs.

**Current limit.** PathPlanner's form asks for the limit on the current **into** the motor controller. Chapter 28 limited the current through the motor itself, the stator current, and that is the one that decides how hard the motor can push. So its 80 is a fair answer here.

**Module offsets.** Where each module sits, from the robot's center: +x forward, +y left, in the same order the book always uses. Front left is (0.197, 0.197), front right is (0.197, -0.197), back left is (-0.197, 0.197), back right is (-0.197, -0.197). If you type a sign wrong, the picture on that page puts a wheel in the wrong corner. Look at it.

**A red line under the picture.** With the example numbers, the app says **Max Optimal Current Limit: 68A**, in red, because your 80 is higher. It is telling you something true. At 68 amps, the motors already push as hard as the tires can grip. With more, the wheels would slip before the limit stops them. For this chapter, leave it at 80, the number that your robot really uses. At learner speeds, a path never asks for that much push. A competition team that wants every bit of acceleration would take the hint and lower the limit, in **both** places.

> **When the box rounds your number**
>
> The app's boxes only show three decimals. You type 0.0254, and the box says 0.025. The file still has your 0.0254. But if you click into that box again later and leave it, the app may save the number it **shows**. For a wheel this small, that is an error of more than 1%. It changes only the **plan** (how hard PathPlanner thinks the motors can push), not where the robot believes it is, because the pose comes from your own `DriveConstants`. So it is harmless here. It is a good example of a habit, though: after you type a number into a tool, look at what it kept. Here, that means looking in `settings.json`.

Now the other tab, **App Settings**:

- **Holonomic Mode**: on. This tells the app you have a swerve drive.
- **Field Image**: the 2026 field, called **Rebuilt**.
- **Default Constraints**: Max Velocity **1.0**, Max Acceleration **1.0**, Max Angular Velocity **180**, Max Angular Accel **360**. These are your learner limits, and every new path starts with them.

Close the settings, and look at what the app did to your project:

```bash
git status
```

There is a new folder, `src/main/deploy/pathplanner`, with a `settings.json` in it. (There is also a `navgrid.json`, a map of the field's obstacles that the app makes by itself. Commit it, and otherwise leave it alone.) Open `settings.json` in VS Code. It is **JSON**, a plain text way to write down names and values, and every number you just typed is in it. Nothing is hidden in the app. If the laptop is lost tomorrow, the repository has it all.

> **The same number in two places**
>
> Your wheel size now lives in `DriveConstants` **and** in `settings.json`. That is exactly what Chapter 21 warned about: one day, somebody will change one and forget the other. You cannot get rid of the second copy, because the app needs it. But you can make a **test** that compares them. It is the first one in Section 32.10.

Commit:

```bash
git add .
git commit -m "Ch32: PathPlanner settings for the Mini Swerve"
```

---

## 32.6 Draw Three Paths and Two Autos

Every path in this chapter starts or ends on Chapter 31's tape mark, at (8.0, 4.0). You can drag points around with the mouse, but for these, type the numbers. Then your paths will match the book's, and the tests in Section 32.10 will pass.

### Path 1: Straight Out

This is the plan you made by hand in Section 32.2. In the project browser, press the **+** above the paths, and rename the new path to `Straight Out` by clicking on its name. Spell it exactly like that. Your code will use the name.

Click its picture to open it. On the side is a list of sections you can open and close. The panel covers half of the field, and your path may be hiding under it. The button with two arrows, at the top of the panel, moves the panel to the other side.

**Waypoints:**

| | X Position (M) | Y Position (M) | Heading (Deg) |
|---|---|---|---|
| Start Point | 8.0 | 4.0 | 0 |
| End Point | 10.0 | 4.0 | 0 |

"Heading" is the direction of travel here (Section 32.2): both ends are moving away from the blue wall.

**Ideal Starting State:** velocity 0, rotation 0. **Goal End State:** velocity 0, rotation 0. "Rotation" is which way the robot faces.

The preview plays by itself, over and over, and you can watch the little robot drive it. At the top of the panel, the app shows how long it will take: about **3 seconds**, which is what you worked out by hand.

Now go back to the project browser. If there is an **Example Path**, delete it, with the three dots on its card.

### Path 2: Out To Corner

Now something a list of distances could not do. The robot leaves the mark moving away from the driver, curves to the **left**, and ends up a meter and a half away and a meter and a half to the left. At the same time, its body turns to the **right**, a quarter turn. Make a new path called `Out To Corner`:

| | X Position (M) | Y Position (M) | Heading (Deg) | Control length (M) |
|---|---|---|---|---|
| Start Point | 8.0 | 4.0 | 0 | Next: 0.8 |
| End Point | 9.5 | 5.5 | 90 | Previous: 0.8 |

- **Ideal Starting State:** velocity 0, rotation **0**.
- **Goal End State:** velocity 0, rotation **-90**.

Before you look at the preview, say what you expect. At the end, which way is the robot **moving**? (Heading 90: toward the blue driver's left.) Which way is it **facing**? (Rotation -90: toward the blue driver's **right**.) It arrives going backward. Now watch, and check.

Drag one of the round handles for a moment, and watch the curve and the time change. Then press Ctrl+Z until it is back.

**Link the ends.** Below the numbers of the start point, there is a button with a chain on it, to **link** the waypoint. Type the name `Mark`, press Enter, and then Confirm. A green chain appears. Link the end point as `Corner`, and then open `Straight Out` and link its start point to `Mark` too. Every waypoint with the same link name moves together, in all of your paths, and the robot's **rotation** there is shared as well. When the tape mark moves, you will change one number, not one in every path. It is the app's version of a named constant.

**Add an event.** A robot usually has something to do on the way. Open **Event Markers**, and add one:

- Click the box with its name, type `Orange Light`, and press Enter. Then open the marker with the small arrow next to it.
- Check **Zoned Event**. Set **End Pos** to **0.8** first, and then **Start Pos** to **0.4**. (In the other order, the start jumps back to 0, because a zone cannot start after its end.) These count along the path in waypoints: 0 is the first, 1 is the second.
- Press the **+** inside the marker, and choose **Named Command**. Type `Orange Light` for its name too, and press Enter.

If a yellow warning triangle stays on the path's card in the project browser, a command has no name yet.

A **named command** is a promise. The app does not know what "Orange Light" does. It writes the name into the file, and your code says what it means. On this robot, it lights the RADIO light while the robot is in that part of the path. On a competition robot, it would lower an intake or spin up a shooter. (Chapter 36 does.)

### Path 3: Back To Mark

A new path, `Back To Mark`. The same curve, the other way around:

| | X Position (M) | Y Position (M) | Heading (Deg) | Control length (M) |
|---|---|---|---|---|
| Start Point | 9.5 | 5.5 | -90 | Next: 0.8 |
| End Point | 8.0 | 4.0 | 180 | Previous: 0.8 |

- **Ideal Starting State:** velocity 0, rotation **-90**: exactly how the last path ended.
- **Goal End State:** velocity 0, rotation **0**: facing away from the driver again.
- Link the start to `Corner` and the end to `Mark`. If you do this first, the app fills in the positions and the rotations for you. Check them against the numbers above. The headings and the control lengths are still yours to type.

Check the headings against your picture of the curve. Leaving the corner, the robot moves to the driver's right (-90). Arriving at the mark, it moves toward the driver (180).

> **Check yourself**
>
> You want the robot to drive this same path home, but to keep facing -90 the whole way. Which **one** number do you change? (Answer at the end of this section.)

### Two autos

A path is one piece of driving. An **auto** is a whole autonomous routine: paths, waits, and named commands, in order or side by side. If that sounds familiar, it is because an auto **is** a command group from Chapter 21, drawn instead of typed.

In the project browser, press the **+** above the autos. Inside an auto, the **+** next to **Sequential Group** adds a command:

1. **`Straight Out`**: check **Reset Odometry**, then add one command: Follow Path, `Straight Out`.
2. **`Out And Back`**: check **Reset Odometry**, then add three commands, in this order: Follow Path `Out To Corner`, a **Wait Command** of **1.0** seconds, and Follow Path `Back To Mark`.

**Reset Odometry** is probably checked already. Make sure. It is the protection from Section 32.3. At the start of the auto, it sets the robot's pose to the beginning of the first path, by calling your own `resetPose`. Check it on every auto that starts a match.

### Paths are code

Look at what you made:

```bash
git status
```

You will see three files in `paths/`, ending in `.path`, and two in `autos/`, ending in `.auto`. They are JSON too. Read `Out To Corner.path`, and find your end point, your rotation of -90, and your event.

These files decide where a real, heavy robot goes. Treat them like code: commit them, review them in pull requests, and write a message that says what changed and why.

```bash
git add .
git commit -m "Ch32: Three paths and two autos from the tape mark"
```

> **An old file does not go away by itself**
>
> If you delete or rename an auto, its old file stays on the **roboRIO**. WPILib's template has a setting for this in `build.gradle`, `deleteOldFiles = false`, with a comment that explains it. It matters because PathPlanner offers a shortcut, `AutoBuilder.buildAutoChooser()`, that puts every auto it finds **on the robot** into the dashboard's menu, including the ones you thought you had deleted. This book lists each auto by name in the code instead. It is one more line per auto, and nothing can end up on the menu by accident.

*Answer to the check:* the **rotation** in the Goal End State, from 0 to -90. None of the waypoints change, because the robot still **moves** the same way. Only where it **faces** is different.

---

## 32.7 Build: Connect the Drive

Here is everything that changes in the code:

| File | What changes |
|---|---|
| `Drive` | `runPathVelocity(...)`, one small method |
| `PathFollowing` (new) | Introduces PathPlanner to the drive, with the `try` and `catch` |
| `RobotContainer` | A named command, the autonomous menu, and the autos |
| `Robot` | A warm-up at startup |
| `AutoLightTest` | Two lines of cleaning up |

### Step 1: A stop that stops

PathPlanner will ask the drive for speeds fifty times a second while a path is running. `runVelocity` already takes robot-relative speeds, so you could hand it over as it is, and it would nearly work. Here is what goes wrong.

When a path is over, PathPlanner asks for zero speed **once**, and then stops calling. In `Out And Back`, the next command is a one second wait, and a wait does not talk to the drive at all. So whatever volts the motors were given in that last call, they **keep**, for a whole second.

For the drive motors, that is fine, because zero speed is zero volts. But the steering is a PID controller, and at that moment each wheel may still be a degree or two away from where it should point. So a small steering voltage is left on, with nobody watching it. When we tried it in a simulator, **all four** wheels swung around during that one second wait, one of them by 250 degrees. The robot did not go anywhere, but the next path started with its wheels pointing the wrong way.

This never happened in teleop, because the default command calls `runVelocity` in every single loop. The cure is to treat "all zeros" from a path as what it means: **stop**. In `Drive.java`, add this method right above `stop()`:

```java
    /**
     * Move the robot the way a path asks. The same as runVelocity, with one difference: all zeros means "the path
     * is over," and then every motor gets zero volts, because nobody may call again for a while (Section 32.7).
     *
     * @param speeds how the robot should move, relative to the robot itself
     */
    public void runPathVelocity(ChassisSpeeds speeds) {
        if (speeds.equals(new ChassisSpeeds())) {
            stop();
        } else {
            runVelocity(speeds);
        }
    }
```

`equals` compares the three speeds inside the two objects (Chapter 10 explained why `==` would not). Everything that is not a complete stop goes to `runVelocity`, so paths get `discretize`, the desaturation, and all the logging you already have.

> **Motors remember**
>
> This is worth keeping for every robot you ever write code for. A motor holds the last thing you told it. Ending a command is not the same as stopping a motor, unless somebody says "stop." Chapter 19's commands had an `end` method for this very reason.

### Step 2: The introduction

Create `src/main/java/frc/robot/commands/PathFollowing.java`:

```java
package frc.robot.commands;

import com.pathplanner.lib.auto.AutoBuilder;
import com.pathplanner.lib.config.PIDConstants;
import com.pathplanner.lib.config.RobotConfig;
import com.pathplanner.lib.controllers.PPHolonomicDriveController;
import com.pathplanner.lib.util.PathPlannerLogging;
import edu.wpi.first.math.geometry.Pose2d;
import edu.wpi.first.wpilibj.Alert;
import edu.wpi.first.wpilibj.Alert.AlertType;
import edu.wpi.first.wpilibj.DriverStation;
import frc.robot.subsystems.drive.Drive;
import frc.robot.util.FieldDirections;
import java.io.IOException;
import org.json.simple.parser.ParseException;
import org.littletonrobotics.junction.Logger;

/** Introduces PathPlanner to our drive, so that paths drawn in its app can become commands (Chapter 32). */
public final class PathFollowing {
    private PathFollowing() {}

    // Feedback (Section 32.3): how hard to steer back toward the path. Starting points, tried only in the simulator.
    public static final double TRANSLATION_KP = 5.0;   // meters per second, per meter of error
    public static final double ROTATION_KP = 5.0;      // radians per second, per radian of error

    private static final Alert settingsAlert = new Alert(
        "PathPlanner settings did not load. Autonomous paths are off.", AlertType.kError);

    /**
     * Tell PathPlanner how to read and move our robot. Call it once, before any path or auto is loaded.
     *
     * @param drive the drive that will follow the paths
     * @return true if paths are ready to use, false if the settings file could not be read
     */
    public static boolean configure(Drive drive) {
        RobotConfig robotConfig;
        try {
            robotConfig = RobotConfig.fromGUISettings();
        } catch (IOException | ParseException e) {
            // The file is missing or damaged. The robot can still play the match without paths, so tell a person and carry on.
            DriverStation.reportError("PathPlanner settings did not load: " + e, false);
            settingsAlert.set(true);
            return false;
        }
        settingsAlert.set(false);

        AutoBuilder.configure(
            drive::getPose,              // where are we?
            drive::resetPose,            // "you are here now," at the start of an auto
            drive::getChassisSpeeds,     // how fast are we moving? Robot-relative
            drive::runPathVelocity,      // move like this. Robot-relative
            createController(),
            robotConfig,
            FieldDirections::isRed,      // should the path be flipped? Asked when each path starts
            drive);                      // the subsystem that paths require

        // Show the path, and where the robot should be on it, next to where it is.
        PathPlannerLogging.setLogActivePathCallback(
            poses -> Logger.recordOutput("PathPlanner/ActivePath", poses.toArray(new Pose2d[0])));
        PathPlannerLogging.setLogTargetPoseCallback(target -> {
            Logger.recordOutput("PathPlanner/TargetPose", target);
            Logger.recordOutput(
                "PathPlanner/ErrorMeters",
                target.getTranslation().getDistance(drive.getPose().getTranslation()));
        });
        return true;
    }

    /** The path's own speeds, plus one P controller each for x, y, and rotation (Section 32.3). */
    public static PPHolonomicDriveController createController() {
        return new PPHolonomicDriveController(
            new PIDConstants(TRANSLATION_KP, 0.0, 0.0),
            new PIDConstants(ROTATION_KP, 0.0, 0.0));
    }
}
```

Go through it from the top.

- **The class** has only `static` methods and a private constructor, like `FieldDirections` in Chapter 30. Nobody needs a `PathFollowing` object.
- **The two gains** are Section 32.3's 5.0 and 5.0, with their units.
- **`settingsAlert`** is `static final`, but its name is not in capital letters, because an `Alert` can change: it turns on and off (Section 31.5 made the same point about `Matrix`).
- **The `try`** is Section 32.4, line by line. `ParseException` has a long import, `org.json.simple.parser.ParseException`. Java has another class with the same name, `java.text.ParseException`. If VS Code offers you both, pick the one with `json` in it.
- **`AutoBuilder.configure(...)`** gets your callbacks, the controller, the robot's numbers, the question about red, and finally `drive` itself. That last one is Chapter 20's **requirement**: every command that follows a path will require the drive, so the sticks' default command steps aside while a path is running.
- **The last part** is two more callbacks, this time for logging. PathPlanner calls the first when a path starts, with the points of the whole path, and the second in every loop, with the pose where the robot should be right now. The log gets both, plus the distance between plan and robot, in meters. That one number, `ErrorMeters`, tells you how well the robot is following.

> **Why not in `Drive`'s constructor?**
>
> PathPlanner's own example does this inside the drive subsystem, and many teams do too. We keep it out for one reason. There is only **one** `AutoBuilder` in the whole program, because everything in it is `static` (Chapter 7). Your tests make a new `Drive` again and again, and each one would quietly take over the one `AutoBuilder`. Setting it up from `RobotContainer`, which is made once, keeps `Drive` simple: it does not know that PathPlanner exists.

### Step 3: `RobotContainer`

Three new imports from libraries, and one of your own:

```java
import com.pathplanner.lib.auto.NamedCommands;
import com.pathplanner.lib.commands.PathPlannerAuto;
import frc.robot.commands.PathFollowing;
import org.littletonrobotics.junction.networktables.LoggedDashboardChooser;
```

`autoLight` is still here, with a new comment, and the autonomous menu from Chapter 24 comes back. It is a `LoggedDashboardChooser`, so the log records which auto you picked:

```java
    // The safe autonomous routine: the RADIO light shows green, and the robot holds still.
    private final Command autoLight;
    // The menu on the dashboard (Chapter 24). AdvantageKit logs the choice.
    private final LoggedDashboardChooser<Command> autoChooser = new LoggedDashboardChooser<>("Auto Routine");
```

At the end of the constructor, **replace** the call to `configureBindings()` with these lines:

```java
        // First the names, then the introduction, and only then the autos that use both (Section 32.7).
        NamedCommands.registerCommand("Orange Light", roboRio.showColor(RadioLEDState.kOrange));
        boolean pathsReady = PathFollowing.configure(drive);
        configureAutoChooser(pathsReady);

        configureBindings();
```

And right below the constructor, three new methods:

```java
    /**
     * Fill the dashboard's menu of autonomous routines.
     *
     * @param pathsReady false if PathPlanner could not be set up. Then "Sit Still" is the only choice
     */
    private void configureAutoChooser(boolean pathsReady) {
        autoChooser.addDefaultOption("Sit Still", autoLight);
        if (pathsReady) {
            autoChooser.addOption("Straight Out", pathAuto("Straight Out"));
            autoChooser.addOption("Out And Back", pathAuto("Out And Back"));
        }
    }

    /**
     * Load an auto drawn in PathPlanner, and hold still when it is over. Package-private, so tests can drive one.
     *
     * @param name the auto's name in the PathPlanner app, spelled exactly the same
     */
    Command pathAuto(String name) {
        return new PathPlannerAuto(name).andThen(drive.holdStill()).withName(name);
    }

    /** For tests: where the robot believes it is. */
    Pose2d getPose() {
        return drive.getPose();
    }
```

Finally, replace `getAutonomousCommand()`:

```java
    /** The command to run in autonomous: whatever the dashboard's menu says. */
    public Command getAutonomousCommand() {
        Command selected = autoChooser.get();
        if (selected == null) {
            return autoLight;   // no answer from the dashboard yet (and in tests, never)
        }
        return selected;
    }
```

**The order in the constructor matters.** Loading an auto reads its files right then. At that moment, PathPlanner must already know what "Orange Light" means, and how to drive the robot. So: names first, then the introduction, then the autos. If the names come last, nothing crashes. The Driver Station shows a warning, and the light just never comes on:

```
PathPlanner attempted to create a command 'Orange Light' that has not been registered with NamedCommands.registerCommand
```

**Why `.andThen(drive.holdStill())`?** Think about who drives when the auto is over. The autonomous period may have seven seconds left. The auto's command has finished, so nothing requires the drive anymore, and the scheduler does what Chapter 20 taught it: it starts the drive's **default command**. That is `DriveWithSticks`. In autonomous, with a driver's hands perhaps already on the controller. `holdStill()` never ends by itself, so it keeps the drive busy until teleop begins.

It also covers a nastier case. If an auto's file is missing or misspelled, `PathPlannerAuto` does not crash. It catches the problem itself, reports it to the Driver Station, and turns into a command that does nothing and requires nothing. Then `holdStill()` is all that is left, and the robot holds still. That is rule 5 of Chapter 27: make the fallback safe.

**Why is "Sit Still" the default?** Because the default is what happens when somebody forgets to choose. If a robot does nothing for 15 seconds, you lose some points. If it drives a path that nobody expected, it could hit something, or someone.

**Load at startup.** The autos are made in the constructor, not when autonomous begins. Reading files and planning trajectories takes a roboRIO a moment, and at startup you have plenty of moments.

> **Events cannot drive**
>
> Named commands that run **during** a path must not require the drive. The path is already using it. PathPlanner checks, and throws an exception as soon as the auto is loaded: `Events that are triggered during path following cannot require the drive subsystem`. That one is a bug, not bad luck, so nobody catches it, and you find out at your desk.

### Step 4: Warm up

The first time a Java program does something complicated, it is slow, because Java is still loading the classes and working out how to run them quickly. On a roboRIO, that can make the first path of the day start late. PathPlanner has a command that practices: it follows a pretend path, with no motors, while the robot is disabled.

In `Robot.java`, add the import for `com.pathplanner.lib.commands.FollowPathCommand`, and two lines at the very end of the constructor:

```java
        // Practice following a path once while disabled, with no motors, so the first real one starts on time (Section 32.7).
        CommandScheduler.getInstance().schedule(FollowPathCommand.warmupCommand());
```

A few seconds after startup, the console says `[PathPlanner] FollowPathCommand finished warmup`.

### Step 5: Keep the old test working

`AutoLightTest` makes a `RobotContainer`, and a `RobotContainer` now sets up the one and only `AutoBuilder`. A test must not leave that behind for the next one (Chapter 23). In its `tearDown()`, add two lines before `DriverStationSim.resetData()`, with imports for `com.pathplanner.lib.auto.AutoBuilder` and `com.pathplanner.lib.auto.NamedCommands`:

```java
        AutoBuilder.resetForTesting();   // new with Chapter 32: RobotContainer sets up PathPlanner
        NamedCommands.clearAll();
```

Build. All **38** tests from Chapter 31 should pass. `AutoLightTest` is worth a thought: it asks for the autonomous command and expects a green light. It still gets one, because in a test nobody has picked anything on a dashboard, and the answer to "no answer yet" is the safe routine.

### Step 6: Watch it drive

Run **WPILib: Simulate Robot Code**, connect AdvantageScope, and open Chapter 31's **2D Field** tab, with the 2026 field. Then set up three things to look at:

1. `RealOutputs` > `Drive` > `Pose`, as the robot. It is already there from last time.
2. `RealOutputs` > `PathPlanner` > `ActivePath`. Drag it in. AdvantageScope guesses how to draw it, and guesses wrong, so click the icon next to its name and choose **Trajectory**. It has values only while the robot is following a path.
3. `RealOutputs` > `PathPlanner` > `TargetPose`. Click its icon too, and choose **Ghost** and a color: a see-through robot. This is the friend from Section 32.1.

In the first seconds after startup, you may see a strange path in the blue corner, with a ghost running along it. That is the warm-up. Let it finish.

Set the alliance to blue in the Simulation GUI. In Elastic, add the **Auto Routine** chooser to your dashboard, as in Chapter 24, and pick `Out And Back`. Now choose **Autonomous** in the Simulation GUI, and sit back.

The robot jumps to the tape mark, because the auto resets the pose. It curves out to the left while its body turns to the right, waits a second, and comes home. Did you see the light? On the simulated roboRIO, look at `RealOutputs` > `RoboRio` > `RadioLed`: it says `kOrange` for the middle of the first path.

Now add a **Line Graph** of `RealOutputs` > `PathPlanner` > `ErrorMeters`. At first, it may look like one huge step and then nothing. The step is the warm-up again: its pretend path is more than 10 meters from your robot. Scroll on the graph to zoom in on the time of your auto, and the scale on the side changes to fit. In our simulator, the robot is never more than about **2 centimeters** from its ghost. It is always a little behind while speeding up, because the pretend motors, like real ones, take a moment to respond, and the P part closes the gap.

### Step 7: Turn the feedback off

What does the feedback really do? Take it away, and look. In `PathFollowing`, set `TRANSLATION_KP` and `ROTATION_KP` to `0.0`. Now the robot does only what the plan says, and never checks. Simulate `Out And Back` again.

The robot still draws roughly the right shape. But by the end of the first path it is more than **20 centimeters** from its ghost, and nothing brings it back, so the second path starts wrong and gets worse. In our simulator, the biggest error grows from about 2 centimeters to about **45**. And this is a perfect world, without carpet, friction, or bumps. Feedforward gets you most of the way, and feedback gets you there.

Put both gains back to 5.0.

### Step 8: Break the settings file

The `catch` has never run. You should not trust code that has never run, so make it run, while the robot is only a simulation.

1. In VS Code, rename `src/main/deploy/pathplanner/settings.json` to `settings-gone.json`.
2. Simulate. The program starts. It does not crash. The console shows your message, ending with the exception and the name of the missing file, and the alert appears on the dashboard: "PathPlanner settings did not load. Autonomous paths are off."
3. Open the chooser. The only choice is `Sit Still`. (The box may look empty until you do. Elastic still remembers the routine you picked before, and it no longer exists.)
4. Rename the file back, and simulate again. The alert is gone, and the menu is full.

That is what Chapter 27 meant by handling an exception. The bad thing still happened. A person was told, and the robot did something safe.

Commit:

```bash
git add .
git commit -m "Ch32: Follow PathPlanner autos, with a menu and a safe default"
```

---

## 32.8 The Other Side of the Field

Everything so far was drawn from the blue side. Half of your matches will be on **red**. Do you have to draw every path again?

No. That is what `FieldDirections::isRed` was for. PathPlanner asks it when each path starts, and if the answer is yes, it **flips** the path.

### What a flip does

The 2026 field has **rotational symmetry**: spin the whole field half a turn around its center, and it looks the same. What the red driver sees is what the blue driver sees. So a path for blue becomes a path for red by giving it the same half turn. The field is 16.54 meters long and 8.07 meters wide, and the half turn is simple arithmetic:

```
red x       = 16.54 - blue x
red y       = 8.07 - blue y
red heading = blue heading + 180
```

The start of your paths, (8.0, 4.0) facing 0:

```
red x = 16.54 - 8.0 = 8.54
red y = 8.07 - 4.0  = 4.07
red heading = 180
```

> **Check yourself**
>
> Where is the corner of `Out To Corner`, (9.5, 5.5) facing -90, for a red robot? (Answer at the end of this section.)

The origin does **not** move. It stays in the blue corner, for both alliances, exactly as Chapter 30 decided. Red's paths simply have different numbers on the same map. That is why your pose, your `TargetPose`, and your logs need no special cases.

> **Not every year's field is like this**
>
> Some fields are **mirrored** instead: one half is the other half seen in a mirror, and then only x and the heading flip. PathPlannerLib is updated for each season's field, which is one more reason to keep its version and your WPILib's version in the same year. When a new game comes out, find out which kind of field it is before you draw anything.

### See it

In the Simulation GUI, set the alliance to **red**, and run `Out And Back` again. On the map, the robot starts near the middle, facing the blue wall, and drives toward it. From above, it looks backward. Now imagine standing behind the **red** wall. The robot drives away from you, curves to your left, turns its body to the right, and comes back. It is the same drawing.

That has a nice result for the shop. Your tape mark works for both alliances. Set Team Station to Red 1, put the robot on the mark facing away from you, and the real robot will drive the very same line on the floor as it did on blue. Only the numbers in the log are different.

One small surprise is waiting there. On red, the **Back** button still says "(8.0, 4.0), facing 180," because Chapter 31's mark is one fixed place on the field. The auto says (8.54, 4.07), because it was flipped. That is a difference of half a meter for the same spot on your floor. Neither is wrong: a shop floor is not a field, and you may pretend that your tape is in either place. But do not press Back in the middle of comparing numbers on red.

*Answer to the check:* x = 16.54 - 9.5 = 7.04, and y = 8.07 - 5.5 = 2.57. The heading is -90 + 180 = 90. The robot faces +y, which is a **red** driver's right, just as -90 was the blue driver's right.

---

## 32.9 On the Floor: The First Robot That Drives Itself

This is the day. A robot that you built the code for is going to cross the floor with nobody's hands on the sticks. Go slowly, and do the steps in order.

### Rules for a robot that drives itself

All of Section 30.9's rules hold: safety glasses, a clear and taped area of at least 4 meters by 4 meters, a driver and a **safety person**, everyone else behind the driver, and every enable announced. These come on top:

1. **The safety person has a finger on the space bar before the enable, and keeps it there until the robot is disabled.** In teleop, letting go of the sticks stops the robot. Here, letting go does nothing. The space bar is the only quick stop. (Enter disables, too, and is the right way to end a run that went well.)
2. **Say what it will do before it does it.** The driver says the name of the auto, and points along the route: "Out and Back. Out this way, curves left, waits, comes home." If the robot does anything else, press the space bar. Do not wait to see what happens.
3. **Look at the menu, out loud.** Read the auto's name from the dashboard. The robot drives what the dashboard says, not what you meant to pick.
4. **The robot starts on the mark. Always.** Its corner in the L, facing away. An auto that begins with Reset Odometry believes you, whether you are right or not.
5. **Nobody unchecks Reset Odometry** to see what happens. Section 32.3 worked out what happens.

### Step 1: Room to drive

`Out To Corner` ends 1.5 meters ahead of the mark and 1.5 meters to its left, and `Straight Out` goes 2 meters ahead. Those distances are for the robot's **center**, so add half a robot on every side, and then more, because this is the first time.

Move your L if you need to, so that the robot starts near the corner of the area that is closest to the driver and on the driver's **right**, with its center at least 0.75 meters from both edges. Then walk the route yourself, with a tape measure. Put a small piece of tape where the center of the robot should be at the end of each path. If there is not a full meter free past the end of `Straight Out`, find a bigger room.

### Step 2: On blocks

Wheels in the air, Team Station on **Blue 1**. Deploy. Watch RioLog for two things: no "PathPlanner settings did not load," and, after a few seconds, `finished warmup`.

1. Choose `Straight Out` in Elastic. Set the Driver Station to **Autonomous**.
2. Safety person ready. "Enabling!" Enable.
3. All four wheels point forward, speed up, cruise, slow down, and stop: three seconds. Then nothing more happens. Push the sticks, gently: still nothing. That is `holdStill()`.
4. Disable. Do the same with `Out And Back`, and watch the RADIO light turn orange on the way out.

On the map in AdvantageScope, the robot drove both routes. On the blocks, it went nowhere. You know why from Section 31.7. It is a good last reminder before the floor: everything the robot knows about where it is comes from its wheels.

### Step 3: Straight Out

Robot on the floor, on the mark. Driver Station disabled, in Autonomous.

1. Read the menu aloud: `Straight Out`. Point along the route.
2. Safety person ready. "Enabling!" Enable. Let it run, and disable when it stops.
3. Measure from the L to the same corner of the robot. It should be close to 2 meters.
4. Write down three numbers: what the tape says, what `Drive/Pose` says, and the biggest value of `PathPlanner/ErrorMeters` during the run.

Do it three times. Then read the next few lines before you change anything.

### Two different mistakes

If the robot did not end up where you wanted it, there are two completely different reasons, and they need different cures:

| | Following error | Odometry error |
|---|---|---|
| The question | Is the **pose** where the **plan** says? | Is the **robot** where the **pose** says? |
| Where you see it | `ErrorMeters`, in the log | Only with a tape measure |
| What causes it | Gains, a wrong feedforward, a path that asks too much | Wheel diameter, slipping, a careless start on the mark |
| What fixes it | This chapter, and Chapter 33 | Chapter 31's calibration, and Chapter 34's camera |

Suppose `ErrorMeters` stays under 3 centimeters, and the pose ends at x = 10.01, but the tape says 1.90 meters. The following is excellent. The robot is sure that it did exactly what it was told. It is just wrong about where it is. No gain in this chapter can fix that. Go back to Section 31.7, Step 2, and measure the wheels.

Always ask in this order: **does the robot follow the plan? Then, does the plan match the floor?**

### Step 4: Out And Back

Robot on the mark. `Out And Back`. Same routine: read it, point, "Enabling!"

It leaves, swings around the bend with its front turning the other way, stops with its light off, waits one second, and comes home. The first time a team sees this, somebody usually cheers. That is allowed, from behind the driver.

Now look at the L. How far is the robot's corner from it, and how far has it turned? Do **five** runs, starting on the mark each time:

| Run | Biggest `ErrorMeters` (cm) | Pose at the end | Corner to L, by tape (cm) | Heading off (degrees) |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |
| 4 | | | | |
| 5 | | | | |

The route is about 4.7 meters long, there and back. Take your drift per meter from Section 31.7, multiply it by 4.7, and compare. Does the robot miss the L by about as much as your odometry drifts? Then the path following is doing its job, and what you are looking at is Chapter 31's drift. Put the table on the fact sheet.

### Step 5: It believes you

Start the robot 20 centimeters to the **right** of the mark, on purpose. Check first that there is room. Run `Out And Back`.

It drives beautifully, and comes back to a spot 20 centimeters to the right of the mark. In the log, everything is perfect. You told it that it was on the mark, and it believed you.

This is how most "the auto is broken" moments happen at events. The code is the same as yesterday, and somebody put the robot down a hand's width away from where it belongs. Careful placement is part of the program. Chapter 34's camera will let the robot check for itself.

### When something looks wrong

| What you see | What it usually means |
|---|---|
| Nothing moves at all | The menu says `Sit Still`, or the Driver Station is in Teleop. Or the auto did not load: read the Driver Station's messages |
| It leaves in a wrong direction at once | **Space bar.** Wrong alliance for where you stand, or the robot was not facing away on the mark |
| It rushes off, much faster than 1 m/s | **Space bar.** The pose was far from the start of the path. Is Reset Odometry checked? |
| It follows well, then swings from side to side, faster and faster | kP is too high for the real robot. Lower it |
| It lags behind the ghost while cruising, and catches up at the end | The feedforward is too small for your carpet. Chapter 33 measures it. For now, P helps |
| The curve is fine, but the heading is far off | You typed a **Rotation** where a **Heading** belongs, or the other way around |
| `ErrorMeters` is small, but the tape disagrees | Odometry, not following. Section 31.7 |
| It drives an auto that you deleted | You are on an old build, or a different branch. Check the commit in the log's metadata (Chapter 26) |

### Step 6: Tune, if you need to

In the simulator, bigger gains always look better. A simulated robot has no loose gears, no flexing frame, and no delay on its sensors. A real one has all three. So this tuning can only be done here, on the floor, with one change at a time:

1. Run `Out And Back`, and note the biggest `ErrorMeters`. If it is under 5 centimeters, you may stop. That is plenty for this chapter.
2. If the robot lags or cuts corners, raise `TRANSLATION_KP` from 5.0 to 6.0. Deploy, run, write it down.
3. If it shakes or weaves, even a little, go **down** instead: 4.0, then 3.0.
4. Do the same for `ROTATION_KP`, watching the heading.

Leave kI at 0. The feedforward does the work that I usually does. A little kD can calm a robot that weaves, but if a robot this small weaves at learner speeds, look for something loose first.

Commit your gains with the reason: `Ch32: Translation kP 4.0, weaved at 5.0 on shop carpet`.

### Step 7: Faster

When five runs in a row come home, and your mentor agrees, raise the limits. Do it in the app, in Settings, by changing the Default Constraints: Max Velocity from 1.0 to 1.5, and Max Acceleration from 1.0 to 1.5. All three paths use the defaults, so they all change together. Deploy, and look at `ErrorMeters` and at the L again.

You will probably find that the error grows, and that the acceleration does more harm than the speed. Hard starts and hard stops are what make wheels slip. Do not go past 2.0 m/s in a 4 meter room, and put the numbers back when you are done.

---

## 32.10 Tests: Six More

What can a test say about a path? More than you might think. The files are part of your code, the math is arithmetic, and the simulator can drive a whole auto much faster than real time.

### One for the stop

Add this to `DriveTest`. It protects Step 1 of Section 32.7:

```java
    @Test
    void theEndOfAPathTurnsEveryMotorOff() {
        FakeModuleIO[] ios = {new FakeModuleIO(), new FakeModuleIO(), new FakeModuleIO(), new FakeModuleIO()};
        Drive drive = new Drive(new FakeGyroIO(), ios[0], ios[1], ios[2], ios[3]);
        drive.periodic();

        drive.runPathVelocity(new ChassisSpeeds(0.0, 0.5, 0.0));   // slide left: every wheel has to turn
        assertTrue(Math.abs(ios[0].steerVolts) > 1.0, "the front left wheel should be steering");

        drive.runPathVelocity(new ChassisSpeeds());   // what PathPlanner sends, once, when a path is over
        for (FakeModuleIO io : ios) {
            assertEquals(0.0, io.driveVolts, 1e-9);
            assertEquals(0.0, io.steerVolts, 1e-9);
        }
    }
```

The pretend modules point straight ahead, and the robot is told to slide left. So every wheel has to turn, and the steering volts are not zero. Then comes the single all-zeros request that PathPlanner sends at the end of a path. Every motor must be off.

### Five for the paths

Create `src/test/java/frc/robot/PathFollowingTest.java`:

```java
package frc.robot;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.pathplanner.lib.auto.AutoBuilder;
import com.pathplanner.lib.auto.NamedCommands;
import com.pathplanner.lib.config.RobotConfig;
import com.pathplanner.lib.path.PathPlannerPath;
import com.pathplanner.lib.trajectory.PathPlannerTrajectoryState;
import edu.wpi.first.hal.AllianceStationID;
import edu.wpi.first.hal.HAL;
import edu.wpi.first.math.geometry.Pose2d;
import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.math.kinematics.ChassisSpeeds;
import edu.wpi.first.wpilibj.simulation.DriverStationSim;
import edu.wpi.first.wpilibj.simulation.RoboRioSim;
import edu.wpi.first.wpilibj.simulation.SimHooks;
import edu.wpi.first.wpilibj2.command.CommandScheduler;
import frc.robot.Constants.RobotMode;
import frc.robot.commands.PathFollowing;
import frc.robot.subsystems.drive.DriveConstants;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import org.json.simple.parser.ParseException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The paths from Chapter 32: the files, the math, and whole autos driven by the simulated robot. */
class PathFollowingTest {
    private static final double LOOP_SECONDS = 0.02;

    @BeforeEach
    void setUp() {
        HAL.initialize(500, 0);
        SimHooks.pauseTiming();   // the clock only moves when a test says so
        DriverStationSim.setAllianceStationId(AllianceStationID.Blue1);
        DriverStationSim.setAutonomous(true);
        DriverStationSim.setEnabled(true);
        DriverStationSim.notifyNewData();
    }

    @AfterEach
    void tearDown() {
        CommandScheduler.getInstance().cancelAll();
        CommandScheduler.getInstance().unregisterAllSubsystems();
        CommandScheduler.getInstance().getDefaultButtonLoop().clear();
        AutoBuilder.resetForTesting();   // AutoBuilder is static: without this, the next test gets the last test's robot
        NamedCommands.clearAll();
        DriverStationSim.resetData();
        DriverStationSim.notifyNewData();
        RoboRioSim.resetData();
        SimHooks.resumeTiming();
    }

    @Test
    void theSettingsFileAgreesWithDriveConstants() throws IOException, ParseException {
        RobotConfig config = RobotConfig.fromGUISettings();

        assertEquals(DriveConstants.WHEEL_DIAMETER_METERS / 2.0, config.moduleConfig.wheelRadiusMeters, 0.0006);
        assertEquals(
            DriveConstants.DRIVE_MOTOR.freeSpeedRadPerSec / DriveConstants.DRIVE_GEAR_RATIO,
            config.moduleConfig.driveMotor.freeSpeedRadPerSec,
            0.5);
        assertEquals(DriveConstants.FRONT_LEFT.location().getX(), config.moduleLocations[0].getX(), 0.001);
        assertEquals(DriveConstants.FRONT_LEFT.location().getY(), config.moduleLocations[0].getY(), 0.001);
        assertEquals(DriveConstants.BACK_RIGHT.location().getX(), config.moduleLocations[3].getX(), 0.001);
        assertEquals(DriveConstants.BACK_RIGHT.location().getY(), config.moduleLocations[3].getY(), 0.001);
    }

    @Test
    void straightOutTakesThreeSecondsLikeTheHandMath() throws IOException, ParseException {
        RobotConfig config = RobotConfig.fromGUISettings();
        PathPlannerPath path = PathPlannerPath.fromPathFile("Straight Out");

        double seconds = path.getIdealTrajectory(config).orElseThrow().getTotalTimeSeconds();

        assertEquals(3.0, seconds, 0.05);
    }

    @Test
    void aRobotFiveCentimetersBehindIsAskedToHurry() {
        PathPlannerTrajectoryState target = new PathPlannerTrajectoryState();
        target.pose = new Pose2d(9.0, 4.0, Rotation2d.kZero);
        target.fieldSpeeds = new ChassisSpeeds(1.0, 0.0, 0.0);
        Pose2d robot = new Pose2d(8.95, 4.0, Rotation2d.kZero);

        ChassisSpeeds speeds = PathFollowing.createController().calculateRobotRelativeSpeeds(robot, target);

        // Section 32.3, Example 1: 1.0 from the path, and 5.0 * 0.05 to catch up.
        assertEquals(1.0 + PathFollowing.TRANSLATION_KP * 0.05, speeds.vxMetersPerSecond, 1e-9);
        assertEquals(0.0, speeds.vyMetersPerSecond, 1e-9);
        assertEquals(0.0, speeds.omegaRadiansPerSecond, 1e-9);
    }

    @Test
    void outAndBackComesHome() {
        List<Pose2d> poses = driveAuto("Out And Back", 9.0);

        assertPose(9.5, 5.5, -90.0, poses.get(205));   // 4.1 s in: waiting at the corner
        assertPose(8.0, 4.0, 0.0, poses.get(poses.size() - 1));
    }

    @Test
    void onRedTheSameAutoIsTurnedAround() {
        DriverStationSim.setAllianceStationId(AllianceStationID.Red1);
        DriverStationSim.notifyNewData();

        List<Pose2d> poses = driveAuto("Out And Back", 9.0);

        // Section 32.8: half a turn around the middle of the field.
        assertPose(8.54, 4.07, 180.0, poses.get(0));   // the start, right after the reset
        assertPose(7.04, 2.57, 90.0, poses.get(205));
        assertPose(8.54, 4.07, 180.0, poses.get(poses.size() - 1));
    }

    /** Drive one auto in the simulator, and return where the robot believed it was after every loop. */
    private static List<Pose2d> driveAuto(String name, double seconds) {
        RobotContainer robotContainer = new RobotContainer(RobotMode.SIM);
        CommandScheduler.getInstance().run();   // one loop first, so the odometry has started (Section 31.6)
        CommandScheduler.getInstance().schedule(robotContainer.pathAuto(name));

        List<Pose2d> poses = new ArrayList<>();
        for (double time = 0.0; time < seconds; time += LOOP_SECONDS) {
            CommandScheduler.getInstance().run();
            poses.add(robotContainer.getPose());
            SimHooks.stepTiming(LOOP_SECONDS);
        }
        return poses;
    }

    /** Within 5 centimeters and 3 degrees. The angles are subtracted as rotations, so 180 and -180 agree. */
    private static void assertPose(double x, double y, double degrees, Pose2d actual) {
        assertEquals(x, actual.getX(), 0.05, "x of " + actual);
        assertEquals(y, actual.getY(), 0.05, "y of " + actual);
        assertEquals(
            0.0, actual.getRotation().minus(Rotation2d.fromDegrees(degrees)).getDegrees(), 3.0, "heading of " + actual);
    }
}
```

Take the tests one at a time.

- **The settings test** is the guard for the number that lives in two places. The wheel radius may differ by about half a millimeter, which forgives the app's rounding. If you measure your wheels again and change only `DriveConstants`, this test turns red and tells you to change the app too. Notice the `throws` in the method's first line, from Section 32.4: here, a missing file **should** be a failure.
- **The three second test** checks PathPlanner against your own hand math from Section 32.2.
- **The hurry test** is Example 1 from Section 32.3, word for word: 5 centimeters behind, so 1.25 instead of 1.0. It uses your constant instead of a typed 1.25, so it still passes after you tune the gain in Section 32.9.
- **`outAndBackComesHome`** drives the whole auto. It builds the simulated robot, runs the scheduler, and checks where the robot is twice: waiting at the corner, and at the end.
- **The red test** does the same on the other alliance, and expects the flipped numbers you worked out in Section 32.8. It also checks the very first loop, for a reason you will see in a moment.

Two lines in there deserve a closer look.

**The clock.** A trajectory is a timetable, and a timetable needs a clock. But a test runs through nine seconds of driving in a fraction of a second. With a real clock, PathPlanner would think no time had gone by, and would still be asking for the start of the path. So the test **stops** the clock with `SimHooks.pauseTiming()`, and moves it forward by exactly 0.02 seconds in every loop with `SimHooks.stepTiming(...)`. The robot cannot tell the difference. This is how robot code gets tested faster than real time.

**One loop first.** In `driveAuto`, the scheduler runs once before the auto is scheduled. A real robot is disabled for at least a few seconds before autonomous, so `Drive.periodic()` has run hundreds of times, and the odometry has started. In a test, you have to remember to do that. Without that line, the auto would set the pose first, and then the odometry's special first loop from Section 31.6 would replace the heading. On blue nobody would notice, because the heading is 0 either way. On red, the robot would start out wrong by half a turn. PathPlanner is so good at recovering that the robot still ends up in the right place, which is why the red test also checks the **start**. Take the line out, and that check fails.

Run the tests: **44 tests, all green** (Chapter 31's 38, one more in `DriveTest`, and five in `PathFollowingTest`).

### Make them fail

A test you have never seen fail is only a hope (Chapter 23). Try each of these, look at which tests turn red, and put it back:

1. In `Drive.runPathVelocity`, delete everything but the call to `runVelocity(speeds)`. Only `theEndOfAPathTurnsEveryMotorOff` fails.
2. In `PathFollowing`, change `FieldDirections::isRed` to `() -> false`. Only `onRedTheSameAutoIsTurnedAround` fails.
3. In the app, change the Wheel Radius to `0.05`, as if somebody had typed the diameter. Four tests fail: `theSettingsFileAgreesWithDriveConstants`, the three second test, and both whole autos. One wrong number in the settings spoils every plan. The settings test is the one that tells you **why**.
4. In the app, drag the end of `Out To Corner` ten centimeters away. Both whole-auto tests fail, with the pose they found in the message.

> **What these tests cannot tell you**
>
> They prove that the files load, that the math is right, that red is flipped, and that the drive follows. They say nothing about your carpet. But think about what happens at an event, when somebody drags a waypoint ten minutes before a match. The tests drive the new path in a second, and tell you whether it still comes home. That is worth a lot.

Commit and push:

```bash
git add .
git commit -m "Ch32: Tests for the settings, the math, and two whole autos"
git push -u origin path-following
```

Open a pull request into `main`. The reviewer checks: every auto has Reset Odometry checked (look for `"resetOdom": true` in the `.auto` files); "Sit Still" is the default; every auto on the menu ends with `holdStill()`; the settings file has **your** robot's mass, not the book's; named commands are registered before the autos are loaded; and the check on GitHub is green.

---

## 32.11 What You Built

- **A plan with a clock**: the trapezoid you worked out by hand, and the same thing for curves, made by PathPlanner from your robot's real numbers.
- **Three paths and two autos**, drawn on the field, saved as files, and reviewed like code.
- **`PathFollowing`**: one method that introduces your drive to PathPlanner, with the plan as feedforward and three P controllers to clean up.
- **The first `catch` on this robot**: a missing file costs you your paths, not your match.
- **An autonomous menu** with a safe default, and autos that hold still when they are done.
- **Both alliances** from one set of drawings.
- **Forty-four tests**, two of which drive a whole auto.

> **What comes next**
>
> Your robot follows a plan. How closely it follows depends on how well the code knows the motors, and right now it knows them only from a data sheet. In Chapter 33, you will run SysId on real brushless motors, replace that number with measured ones, and move the control loops from the roboRIO onto the motor controllers. Then drive `Out And Back` again, and look at `ErrorMeters`. Keep today's table. You will want something to compare it with.

---

## Chapter Summary

> **What you learned in Chapter 32**
>
> * A **path** says where to go. A **trajectory** says where to be, and how fast, at every moment. Following a moving target that is always close beats chasing a goal that is far away.
> * A **trapezoid profile** speeds up, cruises, and slows down inside two limits: top speed and acceleration. Two meters at 1.0 m/s and 1.0 m/s² take 3 seconds.
> * A swerve path needs **two** directions at every point: which way the robot moves, and which way it faces. PathPlanner calls them **heading** and **rotation**.
> * Following is **feedforward** (the plan's own speeds) plus **feedback** (P on x, y, and heading). The limits hold for the plan, **not** for the feedback. A robot that is wrong about where it starts will rush, so every auto resets the pose, and the robot is placed on its mark.
> * New Java: catching a **checked exception** for a reason, a **multi-catch** (`IOException | ParseException e`), `throws` on a test, and **callbacks**: handing your methods to a library as `Supplier` and `Consumer`, so that it can call you.
> * A motor remembers the last thing it was told. When a path ends, somebody has to say **stop**.
> * PathPlanner **flips** paths for red. The origin stays in the blue corner.
> * When the robot misses, ask two questions, in order. Does the pose match the plan? Does the pose match the floor? Gains can only fix the first.

---

## Exercises

### Practice

**1. Plans by hand.** For each path, work out the time to speed up, the distance that takes, the time spent cruising, and the total. The robot starts and ends still.

| Path length | Top speed | Acceleration | Speed-up time | Speed-up distance | Cruise time | Total time |
|---|---|---|---|---|---|---|
| 2.0 m | 1.0 m/s | 1.0 m/s² | 1.0 s | 0.5 m | 1.0 s | 3.0 s |
| 4.0 m | 1.0 m/s | 1.0 m/s² | | | | |
| 4.0 m | 1.5 m/s | 1.0 m/s² | | | | |
| 4.0 m | 1.0 m/s | 2.0 m/s² | | | | |

Which change saved more time on the 4 meter path: half again as much speed, or twice the acceleration? Would the answer be the same on a 2 meter path? Now draw a 4 meter path in the app, and compare its answers with yours. (Do not commit it.)

**2. Be the controller.** The gains are 5.0 and 5.0. For each row, work out the field speeds that the controller asks for.

| Plan's x, y, heading | Plan's speed (x, y, turn) | Robot's x, y, heading | x speed | y speed | turn speed (rad/s) |
|---|---|---|---|---|---|
| 9.00, 4.00, 0° | 1.0, 0, 0 | 9.02, 4.00, 0° | | | |
| 9.00, 4.00, 0° | 1.0, 0, 0 | 8.90, 3.95, 0° | | | |
| 9.50, 5.50, -90° | 0, 0, 0 | 9.50, 5.50, -80° | | | |
| 8.00, 4.00, 0° | 0, 0, 0 | 0.00, 0.00, 0° | | | |

What happened in the last row, and what in this chapter keeps it from happening? Then turn the second row into a test in `PathFollowingTest`.

**3. Flip it.** For the 2026 field, work out the red version of each pose by hand: (2.0, 7.0, 0°), (14.0, 1.0, 180°), and (8.27, 4.035, 90°). One of them hardly moves. Why? Then check yourself with `FlippingUtil.flipFieldPose(...)` from PathPlannerLib, in a small test.

**4. Catch or throw?** For each one, decide: catch it, declare it with `throws`, or leave it alone and fix the code. Give a reason.

1. The robot reads a text file with the drive team's notes at startup, and the file is missing.
2. A test loads a path file, and the file is missing.
3. A named command requires the drive, and PathPlanner throws an `IllegalArgumentException` at startup.
4. A teammate wraps the whole `RobotContainer` constructor in `try { ... } catch (Exception e) {}`, "so it never crashes."

**5. A slow zone.** In the app, open `Out To Corner` and add a **Constraint Zone** from 0.3 to 0.7 with a Max Velocity of 0.5. What happens to the time? Run it in the simulator, and graph the robot's speed. When would you want one on a real field? Name two situations. Then take the zone out again.

**6. Are we on the mark?** On blue, after you press Back on the mark, the pose and the start of the auto should agree. `PathPlannerAuto` has a method, `getStartingPose()`, that says where an auto begins (in blue's numbers). Write an alert that is on, while the robot is **disabled**, whenever the pose is more than 10 centimeters from the start of the chosen auto. On red, they will not agree, even with the robot exactly on the mark. Why not (Section 32.8), and how will you handle it? What kind of mistake can this alert catch, and what kind can it never catch, until Chapter 34?

### Build (Mini Swerve)

Teach the Mini Swerve to drive a path.

1. On branch `path-following`, install PathPlannerLib and the app, and fill in the robot config with **your** robot's mass and size (Section 32.5). Write the mass on the fact sheet.
2. Draw `Straight Out`, `Out To Corner`, and `Back To Mark`, and make the two autos (Section 32.6). Commit them.
3. Add `runPathVelocity` to `Drive`, write `PathFollowing`, and connect the menu, the named command, and the warm-up (Section 32.7, Steps 1 to 5). All 38 old tests still pass.
4. Watch both autos in the simulator, with the ghost and the path (Step 6). Turn the feedback off, and write down how far the robot misses (Step 7). Break the settings file, and see the alert (Step 8).
5. Run `Out And Back` on red in the simulator, and explain the picture to a teammate (Section 32.8).
6. Write the six new tests: **44 tests, all green**. Make each of them fail once (Section 32.10).
7. On blocks, then on the floor: `Straight Out` three times, and `Out And Back` five times. Fill in the table on the fact sheet (Section 32.9, Steps 1 to 4).
8. Start 20 centimeters off the mark, and see the robot believe you (Step 5). Tune only if you need to (Step 6).
9. Push, open the pull request, have a teammate review it against Section 32.10's checklist, wait for green, and merge.

When `Out And Back` comes home to the L three times in a row, about as closely as your drift per meter predicts, and GitHub shows 44 green tests, the Mini Swerve is ready for Chapter 33.

> **Checkpoint**
>
> Stuck, or did the build stop working and you cannot find why? Ask your mentor for the **Chapter 32 checkpoint**: a known-good copy of the project at the end of this chapter. Do not copy it over your work. Compare it with yours, file by file (in VS Code, right-click a file and choose **Select for Compare**, then right-click yours and choose **Compare with Selected**), find the difference, and fix your own code. Then commit as usual.

### Reflect

Answer in 2 to 3 sentences each, and add your answers to `reflections.md`:

1. Chapter 31's Practice 6 drove home with PID alone. Name two things that got better when the robot started to follow a plan with a clock instead.
2. In your own words, what is the difference between a waypoint's Heading and a path's Rotation? Why does a tank robot not need both?
3. The path's top speed is 1.0 m/s, and yet the robot could ask for 2.5. Explain how, and what protects the people in the room.
4. The robot code catches `IOException`, and the settings test declares it. Same exception, opposite choices. Why are both right?
5. After five runs, `ErrorMeters` never went above 3 centimeters, but the robot misses the L by 12. A teammate wants to raise kP. What do you say?
6. Why is "Sit Still" the default, and not your best auto?

If any answer feels shaky, re-read Sections 32.3, 32.4, and 32.9.

### Git

On the `path-following` branch, one commit per idea:

```bash
git add .
git commit -m "Ch32: Add PathPlannerLib"
git add .
git commit -m "Ch32: PathPlanner settings for the Mini Swerve"
git add .
git commit -m "Ch32: Three paths and two autos from the tape mark"
git add .
git commit -m "Ch32: Follow PathPlanner autos, with a menu and a safe default"
git add .
git commit -m "Ch32: Tests for the settings, the math, and two whole autos"
git push -u origin path-following
```

Then look at a path the way a reviewer sees it. Drag the corner of `Out To Corner` by a few centimeters in the app, and run `git diff`. Which lines changed? In how many files, and why? (Think about the linked waypoints.) Could a teammate tell from this diff alone whether the path is still safe? Undo it with `git restore .`

Path files are easy to change by accident, because one careless drag with the mouse is enough. Look at `git status` before every commit. If a `.path` file is on the list and you did not mean to touch it, restore it.

### Collab: Draw It, Drive It

Work in two pairs. One pair draws, the other pair predicts.

1. **Pair A** draws a new path in the app that starts at `Mark` and stays inside your taped area. It has at least one bend, and it ends facing a different way than it started. They do not show it to anyone.
2. **Pair B** gets only the `.path` file, as text. From the JSON, they work out the start, the end, both directions at each end, and about how long it takes. They put tape on the floor where they think the robot will stop, with an arrow for the way it will face.
3. Together: put the path into an auto (with Reset Odometry), add it to the menu, and run it in the **simulator**. Fix it if it leaves the area. Then follow Section 32.9's rules, and run it on the floor.
4. How close was Pair B's tape? Did they get the arrow right? Swap, and do it again.

If both pairs changed `RobotContainer` to add an auto to the menu, you probably have a merge conflict in `configureAutoChooser`. You know what to do (Chapter 11). Both lines stay.

Write down, as a team, one rule for naming paths and autos that would have made this easier. Add it to the fact sheet.

### Explore

- PathPlanner can also plan a route by itself, around obstacles, while the robot is driving. It is called **pathfinding**. Find `AutoBuilder.pathfindToPose` in the documentation. When would a driver want a button for that? When would you **not** want the robot to choose its own way?
- Open AdvantageKit's **TalonFX Swerve** template and find where it calls `AutoBuilder.configure`. Compare it with yours, argument by argument. What are its gains? What does it pass that you do not?
- Find **Point Towards Zones** in the app. Make the robot drive `Out To Corner` while it looks at one fixed spot on the field the whole way. What could a robot do with that in a game with a goal?
- Find an FRC team's public code from the last season on GitHub, and look in `src/main/deploy/pathplanner`. How many paths do they have? How did they name them?

---

> **Additional Resources**
>
> * **PathPlanner documentation**: [pathplanner.dev](https://pathplanner.dev/home.html) the app, the library, and the robot config, from the people who write them
> * **PathPlannerLib, Getting Started**: [pathplanner.dev](https://pathplanner.dev/pplib-getting-started.html) installing the library and configuring `AutoBuilder`, with full examples
> * **PathPlanner Robot Config**: [pathplanner.dev](https://pathplanner.dev/robot-config.html) every setting on the form, and how to measure the hard ones
> * **PathPlanner releases**: [github.com](https://github.com/mjansen4857/pathplanner/releases) the app for Windows, Mac, and Linux, and what changed in each version
> * **WPILib Trapezoidal Motion Profiles**: [docs.wpilib.org](https://docs.wpilib.org/en/stable/docs/software/advanced-controls/controllers/trapezoidal-profiles.html) the same trapezoid from Section 32.2, for elevators and arms too
> * **AdvantageScope 2D Field**: [docs.advantagescope.org](https://docs.advantagescope.org/tab-reference/2d-field) drawing robots, ghosts, and trajectories on the field

---

*Next up, Chapter 33: SysId on the Mini Swerve. The robot follows a plan using numbers from a data sheet. Next, you measure the real ones, and give the motor controllers a bigger job.*

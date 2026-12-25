# Chapter 31: Swerve Odometry and Pose Estimation

In Chapter 30, the Mini Swerve came off its blocks. You pushed a stick away from you, and the robot drove away from you, whichever way its front was pointing. It could do that because the Pigeon 2 told the code, fifty times a second, which way the robot **faced**.

Now ask it a harder question. Drive it across the room, around a chair, and halfway back. Where is it?

You can see the answer. The code cannot. It knows its heading, and it knows how fast each wheel is rolling right now, and that is all. If you asked it to drive back to where it started, it would have no idea which way to go. That was fine while a person held the sticks, because the person's eyes did the job. It stops being fine in the next chapter, when the robot has to follow a path by itself.

You have solved this problem once already. In Chapter 14, the Explorer kept track of its **pose**, its x, its y, and its heading, by adding up tiny moves. That was **odometry**, and nearly everything you learned about it still holds: the field frame, the drift, the teleport problem, "a belief, not a fact." Two things change here. The Mini Swerve has four wheels that can point anywhere, so "how far did I move?" takes a little more work. And instead of plain odometry, you will use a **pose estimator**: odometry with a second door, built so that a camera can walk in later and say, "Actually, you are over here."

By the end of this chapter, your team will have:

- the odometry math for four swerve wheels, worked out by hand, and a neat fact about averages that makes it easy,
- a `SwerveDrivePoseEstimator` inside `Drive`, fed by the wheels and the Pigeon every loop,
- a map in AdvantageScope and in Elastic that shows the Mini Swerve driving across a field,
- a button that says "the robot is on the tape mark," and a cleaner version of Chapter 30's heading reset,
- your robot's **real** wheel diameter, measured by driving instead of with calipers,
- its **drift per meter**, next to the Explorer's number from Chapter 14,
- and thirty-eight tests, green on every push, including one that finally protects `discretize`.

On the Java side, you will learn to read types like `Matrix<N3, N1>`, where the angle brackets hold **sizes** instead of kinds of things, and see why that lets the compiler catch a math mistake before the robot does.

> **How to split this chapter**
>
> Three meetings, the same shape as Chapter 30's.
>
> | Meeting | Sections | Where | Ends with |
> |---|---|---|---|
> | 1 | 31.1 to 31.5 | Anywhere: hand math, trust, and `Matrix`, no robot | Your worked examples in `reflections.md` |
> | 2 | 31.6 and 31.8 | Laptop, in the simulator | A robot driving across a map, and the tests, committed |
> | 3 | 31.7 | The robot, on the floor | A measured wheel diameter and a drift table on the fact sheet |

---

## 31.1 Where Is the Robot?

Stand behind the Mini Swerve and drive it one meter away from you, then one meter to your left. On a tank robot like the Explorer, that takes a turn in the middle, and the robot ends up facing a new direction. On the Mini Swerve, it takes no turn at all. The robot slides out and slides over, facing the same way the whole time.

Now imagine you only had Chapter 14's tools. The Explorer's odometry asked two questions every loop: "how far did my wheels roll?" and "which way am I facing?" Then it moved the pose that far, **in the direction the robot was facing**. For the Explorer, that was always right, because a tank robot can only move the way it points.

For a swerve robot, it is wrong almost all the time. On that second meter, the wheels rolled one meter and the robot faced straight ahead, so the Explorer's odometry would say the robot went forward two meters. It really went one forward and one left. To know where a swerve robot went, the code has to know not just how far each wheel rolled, but **which way it was pointing while it rolled**.

You have both numbers. Since Chapter 29, every module reports how many meters its wheel has rolled (from the drive Kraken) and which way it points (from the CANcoder). This chapter puts them together.

### What the pose is for

It is worth being clear about why this matters, because the robot will not drive any differently at the end of this chapter. What changes is what it **knows**.

- **Chapter 32** compares the robot's pose with where a path says it should be, fifty times a second, and drives to close the gap. No pose, no path.
- **Chapter 34** turns the robot to face a target on the field. The angle to a target depends on where you are standing.
- **Right now**, a pose in the log answers the question every team asks after a strange match: "Where was the robot when that happened?"

> **Belief, then action**
>
> Every robot that moves by itself runs the same loop: **where am I**, **where do I want to be**, **what do I do about it**. Engineers call the first part **localization**, the second **planning**, and the third **control**. You have been building control since Chapter 15. This chapter is localization, and Chapter 32 is planning. A self-driving car, a warehouse robot, and a Mars rover all have the same three boxes.

---

## 31.2 Swerve Odometry by Hand

Chapter 14's odometry did the same three steps every loop, and so will this one:

1. **How far did the robot move since the last loop, in its own frame?** Forward, left, and how much it turned.
2. **Turn that small move into field directions**, using the heading.
3. **Add it to the pose.**

Steps 2 and 3 are the same as before. Step 1 is where four wheels come in.

### Step 1: four small arrows

In one loop, 20 milliseconds, each wheel rolls a tiny distance in the direction it points. Draw that as an arrow, one per wheel. A wheel that rolled 0.010 meters while pointing straight ahead is the arrow (0.010, 0): 1 centimeter forward, nothing to the side. A wheel that rolled 0.010 meters while pointing left (90 degrees) is the arrow (0, 0.010).

If you have the distance and the angle, the arrow comes from Chapter 14's cosine and sine:

```
forward part = distance * cos(angle)
left part    = distance * sin(angle)
```

Here is the neat fact. On a robot whose four wheels sit evenly around its center, like the Mini Swerve:

> **The averages rule**
>
> The robot's own small move, forward and left, is the **average** of the four wheels' arrows.

Why does that work? Section 29.2 showed that every wheel's motion has two parts: the part from the whole robot moving, which is the same for all four wheels, and the part from spinning, which points a different way at each corner. The spinning parts go around in a pinwheel, so when you add the four of them together, they cancel exactly. The front left's spin arrow is the opposite of the back right's, and the front right's is the opposite of the back left's. Averaging throws the spin away and keeps the part they all share.

### Three worked examples

**Example 1: straight ahead.** All four wheels point at 0 degrees and roll 0.010 meters. Every arrow is (0.010, 0). The average is (0.010, 0). The robot moved 1 centimeter forward.

**Example 2: spinning in place.** The wheels point around the pinwheel from Section 29.2, at 135, 45, -135, and -45 degrees, and each rolls 0.010 meters. Their arrows, in the book's order:

| Wheel | Angle | Forward part | Left part |
|---|---|---|---|
| Front left | 135° | -0.0071 | 0.0071 |
| Front right | 45° | 0.0071 | 0.0071 |
| Back left | -135° | -0.0071 | -0.0071 |
| Back right | -45° | 0.0071 | -0.0071 |
| **Average** | | **0** | **0** |

Every wheel rolled, and the robot went nowhere. The average says so.

**Example 3: one wheel slips.** The robot sits still. The front left wheel is on a dusty patch, and it spins 0.040 meters all by itself. Its arrow is (0.040, 0), and the other three are (0, 0). The average is (0.010, 0). Odometry believes the robot moved 1 centimeter forward. It did not move at all.

That last one is worth a second look. The wheel lied by 4 centimeters, but the pose was only wrong by 1, because the other three wheels voted against it. On the Explorer, with only two wheels, the same slip would have cost 2 centimeters. Four wheels do not make odometry immune to slipping, but they do dilute one wheel's mistake.

> **Check yourself**
>
> The front left and back left wheels roll 0.008 meters, the front right and back right roll 0.012 meters, and all four point straight ahead. How far did the robot move? And something else happened too. What? (Answer at the end of this section.)

### What about the turn?

The four wheels can also tell you how much the robot **turned**: that is the part the average threw away. WPILib works it out as well. But the Explorer's odometry did not trust its wheels for the heading, and neither will this one. The gyro measures turning directly, and wheels scrub and slip. So the heading comes from the Pigeon, and the wheels only answer "how far, and which way." If the Pigeon goes silent, the wheels' turn is the backup, as in Section 30.4.

### Step 2: from the robot's frame to the field's

The average is in the robot's frame: forward and left. The pose lives in the field's frame. Chapter 30 turned field speeds into robot speeds by rotating by **minus** the heading. This is the other direction, so rotate by **plus** the heading, θ:

```
x change = forward * cos(θ) - left * sin(θ)
y change = forward * sin(θ) + left * cos(θ)
```

If the robot moved 0.010 forward while facing 90 degrees, then `cos(90°) = 0` and `sin(90°) = 1`, so the x change is 0 and the y change is 0.010. A robot facing the blue driver's left that moves "forward" goes to the driver's left. Good.

One more, with both parts. The robot faces 30 degrees, and moved 0.010 forward and 0.002 left:

```
x change = 0.010 * 0.866 - 0.002 * 0.5   = 0.0077
y change = 0.010 * 0.5   + 0.002 * 0.866 = 0.0067
```

### Step 3: add it up

If the pose was (8.000, 4.000), it is now (8.0077, 4.0067). Do that fifty times a second, forever. That is swerve odometry, all of it.

> **The little arc, again**
>
> WPILib does one more thing. If the robot turned during those 20 milliseconds, it did not move in a perfectly straight line; it moved along a tiny arc. WPILib's odometry works out where the arc ends, with a method called `exp` on `Pose2d` (Chapter 14 met it). Section 30.7's `discretize` is the same arc math run the other way around. `discretize` asks, "what do I tell the wheels, so that the arc ends where I want?" Odometry asks, "the wheels did this, so where did the arc end?" The robot plans with one and keeps track with the other.

### WPILib's version

WPILib has a small class for "how far has this wheel rolled, and which way does it point": **`SwerveModulePosition`**. It looks a lot like Chapter 29's `SwerveModuleState`, and the two are easy to mix up:

| Class | Holds | Answers |
|---|---|---|
| `SwerveModuleState` | speed in meters per second, and an angle | "What is this wheel doing **right now**?" |
| `SwerveModulePosition` | distance in meters, and an angle | "How far has this wheel rolled **in total**, and where does it point?" |

You hand the odometry an array of four positions every loop. It remembers the last four, subtracts, makes the arrows, finds the best single motion that fits all four (for our robot, the average), rotates, and adds.

*Answer to the check:* the average is (0.008 + 0.008 + 0.012 + 0.012) / 4 = 0.010 meters forward. The right side rolled further than the left, so the robot also turned a little to the left, counterclockwise.

---

## 31.3 Why Distance, and Not Speed?

A fair question: the code already has the robot's speed. `getChassisSpeeds()` has given it since Chapter 29. Why not just multiply the speed by 0.02 seconds and add that up?

You could, and it would nearly work. Here is why distance is better.

**A speed is a snapshot. A distance is a total.** Suppose the robot's code has a slow moment, and one loop takes 60 milliseconds instead of 20. With speed times 0.02, you count 20 milliseconds of driving and miss the other 40. They are gone for good. With distance, the next reading simply includes everything the wheel rolled, however long the loop took. The drive Kraken's encoder never stops counting while your code is busy.

**Mistakes in a speed add up. Mistakes in a total do not.** If one speed reading is a little too high, its error goes into the pose and stays there. If one distance reading is a little too high, the next one is right again, and the difference between them corrects it.

Chapter 30's backup heading, the one that takes over when the Pigeon goes silent, used speed times loop time. It was the simplest thing that worked. In Section 31.6 you will switch it to distances too, for exactly these reasons.

> **Rolling backward is fine**
>
> Remember `optimize` (Section 29.6): to go forward, a wheel may point **backward** and roll in reverse. Does that confuse odometry? Work out the arrow. A wheel at 180 degrees that rolls -0.010 meters has a forward part of -0.010 × cos(180°) = -0.010 × -1 = **+0.010**. Two minus signs, one forward centimeter. The arrow comes out the same as a wheel at 0 degrees rolling +0.010. A module's total distance can go up and down all match long, and only the changes matter.

---

## 31.4 When Two Sources Disagree: The Pose Estimator

Odometry drifts. You measured it on the Explorer, and Section 14.8 explained why it can never be fixed from the inside: every loop adds a tiny error, and nothing ever takes one out. The cure is to look at something in the world whose position you know. On an FRC field, those are **AprilTags**, and in Chapter 34 a camera will see one and say, "From here, I think the robot is at (8.30, 4.10)."

When that happens, the robot has two answers. The wheels say (8.00, 4.00). The camera says (8.30, 4.10). Which one do you believe?

Believing only the wheels means the drift never goes away. Believing only the camera is just as bad: camera answers are noisy, so the pose would jump around by several centimeters every time a new picture arrived, and there is no answer at all when no tag is in view.

You want something in between: **lean toward the camera a little, every time it speaks.** The wheels keep the pose smooth from moment to moment. The camera slowly pulls the drift out. That is what a **pose estimator** does, and it is the reason this chapter uses WPILib's `SwerveDrivePoseEstimator` instead of its plainer cousin, `SwerveDriveOdometry`. WPILib's documentation describes it as a drop-in replacement: until someone gives it a camera answer, it behaves **exactly** like odometry. You get today's odometry and leave a door open for Chapter 34.

### How much is "a little"?

You tell the estimator how far off each source tends to be, as a number called a **standard deviation**.

If you measured the same thing a hundred times with a wobbly sensor, the answers would scatter around the truth. The standard deviation says how wide the scatter is. A standard deviation of 0.1 meters means that most answers (about two out of three) land within 0.1 meters of the truth. Small number, tight scatter, trust it more. Big number, wide scatter, trust it less.

WPILib's default numbers are **0.1** for the wheels and gyro, and **0.9** for the camera, for x and y in meters and for the heading in radians. From those, the estimator works out how far to move toward each camera answer. Inside, there is some serious math with a famous name, a **Kalman filter**. For this estimator, it comes down to one fraction you can do in your head:

```
pull = wheels / (wheels + camera)
     = 0.1 / (0.1 + 0.9)
     = 0.1
```

Each camera answer pulls the pose **10% of the way** toward itself. In the example above, x moves from 8.00 to 8.03, and y from 4.00 to 4.01.

That sounds like nothing. But cameras answer many times a second. After one answer, 90% of the disagreement is left. After two, 0.9 × 0.9 = 81%. After seven, a bit less than half. After fifty, half a percent. The pose slides smoothly onto the truth in a couple of seconds, and one bad picture can only move it a tenth of the way to a wrong place.

| Wheels | Camera | Pull | What it feels like |
|---|---|---|---|
| 0.1 | 0.1 | 50% | Jumpy: every picture moves the robot halfway |
| 0.1 | 0.3 | 25% | Quick to correct, a little nervous |
| 0.1 | 0.9 | 10% | WPILib's default: smooth and patient |
| 0.1 | 3.0 | 3% | Barely listens to the camera |

Only the **ratio** matters here. 0.2 and 1.8 give the same 10% as 0.1 and 0.9.

> **Check yourself**
>
> The wheels are set to 0.1 and the camera to 0.4. The pose says x = 2.00, and the camera says x = 2.50. What does the pose say after one camera answer? After two, if the camera says the same thing again? (Answer at the end of this section.)

### The camera is always late

There is one more trick inside, and it is a clever one. Taking a picture, finding the tag, doing the math, and sending the answer to the roboRIO takes time, often some tens of milliseconds. By the time the answer arrives, the robot has moved on.

Say the robot is driving at 1 meter per second and the answer is 0.1 seconds old. The camera says, "You are at x = 0.90," and it is **right**: the robot was at 0.90 when the picture was taken. But the pose now says 1.00, and that is right too. Compare the two directly, and you see a 10 centimeter disagreement that does not exist. The estimator would pull the pose backward, away from the truth, on every single picture.

So a camera answer comes with a **timestamp**: when the picture was taken. The estimator keeps a short memory of its own past, the last 1.5 seconds of odometry. It looks up where the wheels said the robot was **at that moment**, compares the camera with that, and then carries the correction forward to now. In this example, it finds 0.90 in its memory, sees no disagreement, and changes nothing. This is called **latency compensation**, and you get it for free. One of your tests in Section 31.8 checks this very example.

> **Trust is a design choice**
>
> Blending two imperfect answers by how much you trust each one has a name you met in Chapter 9: **sensor fusion**. Your phone does it with GPS and its motion sensors. Airplanes do it with half a dozen instruments. The math is the easy part, because WPILib wrote it. The hard part is choosing honest numbers, and in Chapter 34 you will find that the right trust for a camera depends on how far away the tag is. Chapter 25 pointed out that these numbers are perfect for **replay**: record one run, then try different trust numbers against the same log.

*Answer to the check:* the pull is 0.1 / (0.1 + 0.4) = 0.2, or 20%. The gap is 0.50, so the pose moves 0.10, to **2.10**. The gap is now 0.40, and 20% of that is 0.08, so the second answer moves it to **2.18**.

---

## 31.5 New Java: Types That Carry Sizes

Here is the constructor you are about to call, as its Javadoc shows it:

```java
public SwerveDrivePoseEstimator(
    SwerveDriveKinematics kinematics,
    Rotation2d gyroAngle,
    SwerveModulePosition[] modulePositions,
    Pose2d initialPoseMeters,
    Matrix<N3, N1> stateStdDevs,
    Matrix<N3, N1> visionMeasurementStdDevs)
```

The first four make sense. The last two are the trust numbers. But what is a `Matrix<N3, N1>`?

A **matrix** is a grid of numbers with rows and columns. You have not needed one so far, and you do not need any matrix math now. Here it is only a box for three numbers: one for x, one for y, one for the heading, stacked in a column. Three rows, one column.

The angle brackets are Chapter 24's generics. In `List<Command>`, the type inside the brackets says **what kind of thing** the list holds. In `Matrix<N3, N1>`, the brackets say something new: **how big it is**. `N3` and `N1` are real classes in WPILib, in the package `edu.wpi.first.math.numbers`, and there is one for every size from 0 to 20. Nobody ever makes much use of an `N3` object. The class exists so that its **name** can go between the brackets, like a label on a box. Read `Matrix<N3, N1>` aloud as "a matrix with 3 rows and 1 column."

### Making one

`VecBuilder.fill` makes a single-column matrix from the numbers you give it:

```java
import edu.wpi.first.math.VecBuilder;

VecBuilder.fill(0.1, 0.1, 0.1)
```

Look it up in the Javadoc, and you will find that `fill` is **overloaded** (Chapter 11): there is a version with one number, a version with two, a version with three, and so on. The three-number version returns a `Vector<N3>`. And `Vector<R>` is declared as `extends Matrix<R, N1>`: a vector **is a** matrix with one column (Chapter 20's inheritance). So a `Vector<N3>` fits anywhere a `Matrix<N3, N1>` is wanted.

### What the labels buy you

Suppose you forget the heading, and write only two numbers:

```java
Matrix<N3, N1> trust = VecBuilder.fill(0.1, 0.1);
```

It does not compile:

```
error: incompatible types: Vector<N2> cannot be converted to Matrix<N3,N1>
```

Read it the Chapter 24 way, by putting the sizes into words: "You gave me 2 rows, and I need 3 rows and 1 column." The mistake is found on your laptop, in the second you make it, with the exact line number.

Now picture the same method if WPILib had used a plain array, `double[] stateStdDevs`. An array's type does not say how long it is. `new double[] {0.1, 0.1}` would compile happily, and you would find out when the robot program started, with an `ArrayIndexOutOfBoundsException` (Chapter 28), possibly at an event. Moving a mistake from "when it runs" to "when it compiles" is the best trade in programming, and good library designers go a long way to offer it to you.

> **What the compiler cannot check**
>
> The labels say how **many** numbers there are, not what they mean. `VecBuilder.fill(0.1, 0.1, 5.0)` and `VecBuilder.fill(5.0, 0.1, 0.1)` have the same type. The order is x, y, heading, and the units are meters, meters, **radians**. That part is still up to you, which is why the code in the next section gives each number a name with its unit in it.

> **Do not make it a constant**
>
> It is tempting to write `public static final Matrix<N3, N1> CAMERA_TRUST = ...`. But a `Matrix` has a `set` method, so anyone holding it can change its numbers. Chapter 28 made the same point about arrays: a `static final` that points at something changeable is not really constant. The next section keeps the plain `double`s as constants, and builds the matrix where it is used.

---

## 31.6 Build: A Robot That Knows Where It Is

Here is everything that changes:

| File | What changes |
|---|---|
| `Module` | `getPosition()`: how far this wheel has rolled, and where it points |
| `DriveConstants` | The four trust numbers |
| `Drive` | The pose estimator, `getPose`, `resetPose`, and a simpler heading reset. Chapter 30's offset goes away |
| `Constants` | `FieldConstants.TAPE_MARK` |
| `RobotContainer` | Back means "the robot is on the tape mark" |

Work on a new branch:

```bash
git checkout main
git pull
git checkout -b swerve-odometry
```

### Step 1: `Module.getPosition()`

In `Module.java`, import `edu.wpi.first.math.kinematics.SwerveModulePosition`, and add one method right after `getState()`:

```java
    /** How far this wheel has rolled since power-on, and which way it points now, measured. A new object every call. */
    public SwerveModulePosition getPosition() {
        return new SwerveModulePosition(inputs.drivePositionMeters, getAngle());
    }
```

Compare it with `getState()` just above it. Same angle, but a distance instead of a speed. Like `getState()`, it makes a new object every call, so nobody can change the module's readings through it (Section 29.7).

### Step 2: The trust numbers

In `DriveConstants.java`, right after `LOOP_SECONDS`:

```java
    // How far off we expect each source of the pose to be (Section 31.4): standard deviations, in meters and radians.
    // These are WPILib's defaults, not measurements. Bigger means "trust it less."
    public static final double WHEELS_STD_DEV_METERS = 0.1;
    public static final double GYRO_STD_DEV_RADIANS = 0.1;
    public static final double CAMERA_STD_DEV_METERS = 0.9;
    public static final double CAMERA_STD_DEV_RADIANS = 0.9;
```

The camera's numbers do nothing until Chapter 34, because there is no camera yet. They are here because the constructor asks for them, and because writing down WPILib's defaults makes them something you can see and change.

### Step 3: `Drive`

This is the heart of the chapter. Here is the whole file, except for `motorCheck()` and `spinAlone(...)` at the end, which do not change:

```java
package frc.robot.subsystems.drive;

import edu.wpi.first.math.VecBuilder;
import edu.wpi.first.math.estimator.SwerveDrivePoseEstimator;
import edu.wpi.first.math.geometry.Pose2d;
import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.math.geometry.Twist2d;
import edu.wpi.first.math.kinematics.ChassisSpeeds;
import edu.wpi.first.math.kinematics.SwerveDriveKinematics;
import edu.wpi.first.math.kinematics.SwerveModulePosition;
import edu.wpi.first.math.kinematics.SwerveModuleState;
import edu.wpi.first.wpilibj.Alert;
import edu.wpi.first.wpilibj.Alert.AlertType;
import edu.wpi.first.wpilibj.DriverStation;
import edu.wpi.first.wpilibj.smartdashboard.Field2d;
import edu.wpi.first.wpilibj.smartdashboard.SmartDashboard;
import edu.wpi.first.wpilibj2.command.Command;
import edu.wpi.first.wpilibj2.command.Commands;
import edu.wpi.first.wpilibj2.command.SubsystemBase;
import org.littletonrobotics.junction.Logger;

/** The Mini Swerve's drive: four modules, a gyro, the swerve math, and where the robot is (Chapters 28 to 31). */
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

    // The Pigeon's yaw, or, while the Pigeon is silent, carried on from the wheels (Section 30.4).
    private Rotation2d rawHeading = Rotation2d.kZero;

    // Where the robot is on the field (Section 31.6). The estimator keeps the heading offset for us now.
    private final SwerveDrivePoseEstimator poseEstimator;
    private SwerveModulePosition[] lastPositions;
    private boolean odometryStarted = false;
    private final Field2d field = new Field2d();   // the map on the dashboard (Chapter 14)

    public Drive(GyroIO gyroIO, ModuleIO frontLeftIO, ModuleIO frontRightIO, ModuleIO backLeftIO, ModuleIO backRightIO) {
        this.gyroIO = gyroIO;
        modules = new Module[] {
            new Module(frontLeftIO, DriveConstants.FRONT_LEFT),
            new Module(frontRightIO, DriveConstants.FRONT_RIGHT),
            new Module(backLeftIO, DriveConstants.BACK_LEFT),
            new Module(backRightIO, DriveConstants.BACK_RIGHT)
        };

        lastPositions = getModulePositions();
        poseEstimator = new SwerveDrivePoseEstimator(
            kinematics,
            rawHeading,
            lastPositions,
            Pose2d.kZero,
            VecBuilder.fill(
                DriveConstants.WHEELS_STD_DEV_METERS,
                DriveConstants.WHEELS_STD_DEV_METERS,
                DriveConstants.GYRO_STD_DEV_RADIANS),
            VecBuilder.fill(
                DriveConstants.CAMERA_STD_DEV_METERS,
                DriveConstants.CAMERA_STD_DEV_METERS,
                DriveConstants.CAMERA_STD_DEV_RADIANS));
        SmartDashboard.putData("Field", field);
    }

    @Override
    public void periodic() {
        // Read everything first: the modules, then the gyro (Section 29.8's "read, compute, act").
        for (Module module : modules) {
            module.periodic();
        }
        gyroIO.updateInputs(gyroInputs);
        Logger.processInputs("Drive/Gyro", gyroInputs);
        updatePose();

        // Disabled means stopped. Then nothing old is waiting in a motor when the robot is enabled again.
        if (DriverStation.isDisabled()) {
            stop();
        }

        Logger.recordOutput("Drive/MeasuredStates", getModuleStates());
        Logger.recordOutput("Drive/MeasuredSpeeds", getChassisSpeeds());
        Logger.recordOutput("Drive/FieldSpeeds", getFieldSpeeds());
        // The wheels' own opinion of the turn rate, to graph against the Pigeon's (Section 31.7).
        Logger.recordOutput(
            "Drive/WheelTurnRateDegreesPerSecond", Math.toDegrees(getChassisSpeeds().omegaRadiansPerSecond));
        Logger.recordOutput("Drive/Pose", getPose());
        Logger.recordOutput("Drive/Heading", getHeading());
        Logger.recordOutput("Drive/HeadingDegrees", getHeading().getDegrees());
        field.setRobotPose(getPose());
    }

    /** One step of odometry: how far did each wheel roll since the last loop, and which way? (Section 31.2) */
    private void updatePose() {
        SwerveModulePosition[] positions = getModulePositions();
        if (!odometryStarted) {
            // The first loop has nothing to compare with. The motors may already have counted for hours.
            lastPositions = positions;
        }
        updateRawHeading(kinematics.toTwist2d(lastPositions, positions));

        if (odometryStarted) {
            poseEstimator.update(rawHeading, positions);
        } else {
            // Start counting from here: same place, facing wherever the raw heading says.
            poseEstimator.resetPosition(rawHeading, positions, new Pose2d(getPose().getTranslation(), rawHeading));
            odometryStarted = true;
        }
        lastPositions = positions;
    }

    /**
     * The Pigeon's yaw if it is answering; if not, carry the last heading on by what the wheels say (Section 30.4).
     *
     * @param moved how the wheels say the robot moved since the last loop
     */
    private void updateRawHeading(Twist2d moved) {
        if (gyroInputs.connected) {
            rawHeading = Rotation2d.fromDegrees(gyroInputs.yawDegrees);
        } else {
            rawHeading = rawHeading.plus(Rotation2d.fromRadians(moved.dtheta));
        }
        gyroSilentAlert.set(!gyroInputs.connected);
    }

    /** Where we believe the robot is on the field, and which way it faces (Section 31.4). */
    public Pose2d getPose() {
        return poseEstimator.getEstimatedPosition();
    }

    /**
     * Say where the robot is on the field, right now: its place and its heading. No sensor is reset (Section 31.6).
     *
     * @param pose the robot's true field pose at this moment
     */
    public void resetPose(Pose2d pose) {
        poseEstimator.resetPose(pose);
        System.out.println(String.format(
            "Pose reset to (%.2f, %.2f) facing %.1f degrees",
            pose.getX(), pose.getY(), pose.getRotation().getDegrees()));
    }

    /** Which way the robot faces on the field: 0 is away from the blue wall, counterclockwise positive. */
    public Rotation2d getHeading() {
        return getPose().getRotation();
    }

    /**
     * Say which way the robot faces on the field, right now. Its place on the field does not change (Section 31.6).
     *
     * @param heading the robot's true field heading at this moment
     */
    public void resetHeading(Rotation2d heading) {
        poseEstimator.resetRotation(heading);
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

    /** Every module's rolled distance and angle, in the book's order. A new array every call (Section 29.7). */
    public SwerveModulePosition[] getModulePositions() {
        SwerveModulePosition[] positions = new SwerveModulePosition[modules.length];
        for (int i = 0; i < modules.length; i++) {
            positions[i] = modules[i].getPosition();
        }
        return positions;
    }

    /** Forward kinematics: how the robot is really moving, worked out from its four wheels. Robot-relative. */
    public ChassisSpeeds getChassisSpeeds() {
        return kinematics.toChassisSpeeds(getModuleStates());
    }

    /** The same measured motion, seen from the field: +x away from the blue wall, +y to a blue driver's left. */
    public ChassisSpeeds getFieldSpeeds() {
        return ChassisSpeeds.fromRobotRelativeSpeeds(getChassisSpeeds(), getHeading());
    }

    /** Hold the robot at one robot-relative speed while the button is held: the kinematics check (Section 29.9). */
    public Command kinematicsCheck(String name, ChassisSpeeds speeds) {
        return runEnd(() -> runVelocity(speeds), this::stop).withName(name);
    }

    // motorCheck() and spinAlone(...) are unchanged from Chapter 28.
}
```

(Keep your `motorCheck()` and `spinAlone(...)` exactly as they are.)

Walk through what is new:

- **The constructor** builds the estimator from six things: our kinematics object, the heading right now, the four module positions right now, a starting pose, and the two sets of trust numbers. The starting pose is `Pose2d.kZero`, the blue corner, facing the red wall. That is not true, and it does not pretend to be: it is where the pose sits until somebody says where the robot really is.
- **`updatePose()`** replaces the call to `updateRawHeading()` in `periodic()`. It reads the four positions once, uses them for the backup heading, hands them to the estimator, and remembers them for next time. Its order is the "read, compute" half of Chapter 29's "read, compute, act."
- **`odometryStarted`** deals with the very first loop, and it is there because of a real trap, explained below.
- **`updateRawHeading(moved)`** still does Section 30.4's job: the Pigeon if it answers, the wheels if not. What changed is how the wheels answer. `kinematics.toTwist2d(before, after)` is Section 31.2's Step 1: it takes two sets of positions and returns a **`Twist2d`**, a small class with three public numbers, `dx`, `dy`, and `dtheta`: forward, left, and turned. Only `dtheta` is used here. No loop time anywhere, so a slow loop no longer makes the backup heading fall behind (Section 31.3).
- **`getHeading()`** is now "the heading part of the pose." There is one answer to "which way are we facing," and it lives in one place. Field-oriented driving uses it without a single change.
- **`resetHeading(heading)`** calls the estimator's `resetRotation`. Chapter 30 kept a `headingOffset` and worked it out by hand. The estimator has the same offset inside, so ours can go.
- **`resetPose(pose)`** says "you are **here**, facing **this** way."
- **`getFieldSpeeds()`** is the method Section 30.3 promised you would want: `fromRobotRelativeSpeeds` takes the robot's measured motion and turns it into field directions. It is only logged for now. Graph its x while you push the stick away from you, and it goes up, whichever way the robot faces.
- **`Field2d`** is Chapter 14's map object. AdvantageScope does not need it, because it reads `Drive/Pose` straight from the log. Elastic does, for the driver's dashboard.

> **The first loop is special**
>
> Odometry works on changes, so what does it compare the first reading with? The estimator is built in the constructor, before anything has been read, so it starts with four zeros. That is fine if the motors really start at zero. Often they do not. A Talon FX counts from when **it** got power, not from when your code started. Deploy new code after ten minutes of driving, and the roboRIO's program restarts while the Krakens keep their counts. The first reading might say 12.3 meters, and odometry would conclude that the robot just drove 12.3 meters in one loop.
>
> This is Chapter 14's teleport problem, coming from a new direction. The fix is Chapter 14's too: on the first loop, tell the estimator "count from **these** readings" with `resetPosition`, and start adding on the second.

> **`resetPosition`, `resetPose`, `resetRotation`**
>
> The estimator has several resets, and the difference matters. **`resetPosition(gyro, positions, pose)`** takes fresh sensor readings and says "count from these." **`resetPose(pose)`** keeps counting from the readings it saw last, and only changes where the robot is. **`resetRotation(heading)`** changes only the heading and leaves x and y alone. In Chapter 14, `resetPose` was a method you had to write yourself, and it reset the encoders and the gyro along the way. Here, no sensor is ever reset. The Krakens and the Pigeon keep counting, the corrections live in the code, and so the whole thing replays from a log (Section 30.4).

### Step 4: A place to start from

The estimator can only add up moves. Somebody has to tell it where it started. At a match, the autonomous routine will do that (Chapter 32), and later a camera can (Chapter 34). In your shop, you need a **mark on the floor** and a button that says "the robot is on the mark."

Your shop is not a field, so pretend. Say the mark is at (8.0, 4.0), which is close to the middle of an FRC field: that field is about 16.5 meters long and 8 meters wide. Being near the middle means the robot stays on the map whichever way you drive, and 8 and 4 are easy numbers to subtract in your head.

In `Constants.java`, import `edu.wpi.first.math.geometry.Translation2d`, and add a group after `OperatorConstants`:

```java
    /** Places on the field, always measured from the blue corner (Section 30.2). */
    public static final class FieldConstants {
        private FieldConstants() {}

        // Our tape mark on the shop floor. We pretend it sits near the middle of a real field (Section 31.6).
        public static final Translation2d TAPE_MARK = new Translation2d(8.0, 4.0);
    }
```

A `Translation2d` cannot change once it is made (Chapter 14), so this one is safe as a constant.

Then, in `RobotContainer.java`, add two imports, `edu.wpi.first.math.geometry.Pose2d` and `frc.robot.Constants.FieldConstants`, and one binding right after Start's:

```java
        // Any mode except autonomous: Back says "the robot is on the tape mark, facing straight away from me" (Section 31.6).
        controller.back().and(RobotModeTriggers.autonomous().negate()).onTrue(
            Commands.runOnce(() -> drive.resetPose(new Pose2d(
                    FieldConstants.TAPE_MARK, FieldDirections.awayFromDriver(FieldDirections.isRed()))))
                .ignoringDisable(true)
                .withName("Reset Pose"));
```

Add its row to the controls table in the Javadoc, under Start's:

```java
     * Not auto       Back           Reset pose: "the robot is on the tape mark, facing straight away from me"
```

It has the same shape as Start's binding, for the same reasons (Section 30.8): it works while disabled, it is blocked in autonomous, and it does not interrupt driving.

The two buttons now do two clearly different jobs:

| Button | It says | It changes |
|---|---|---|
| **Start** | "The robot faces straight away from me" | The heading only. x and y stay |
| **Back** | "The robot is **on the mark**, facing straight away from me" | x, y, and the heading |

> **Why keep Start at all?**
>
> Because a driver in the middle of a match cannot put the robot on a tape mark. If the heading goes wrong, they can still turn the robot to face down the field and press Start, and the controls are right again. Before this chapter, that was the whole story. Now it matters that Start leaves x and y alone: fixing the heading should not throw away everything the robot knows about its place.

### Step 5: Watch it drive

Build. All 31 of Chapter 30's tests should still pass, with no changes. You replaced the insides of the heading, its reset, and its backup, and from the outside they behave the way they always did. Being able to do that without worrying is a large part of what tests are for.

Run **WPILib: Simulate Robot Code**, and connect AdvantageScope with **File** > **Connect to Simulator**.

1. Add a **2D Field** tab with the **+** button (Section 25.3).
2. Choose the **2026** FRC field. The book uses WPILib 2026, whose fields have their origin in the blue corner. AdvantageScope puts the origin of 2027's and later fields in the **center**, so on one of those your robot would appear in the wrong place.
3. Drag `RealOutputs` > `Drive` > `Pose` into the **Poses** list at the bottom.

A robot appears in the blue corner, half off the field, because nobody has told it where it is. (It is also drawn too big. The tab's smallest FRC robot is 24 inches, and yours is smaller.)

In the Simulation GUI, set the alliance station to blue. Press **Back** on your controller. The terminal says:

```
Pose reset to (8.00, 4.00) facing 0.0 degrees
```

and the robot jumps to the middle of the map. Enable Teleop, and drive.

Push away from you: it moves toward the red wall. Push left: it slides toward the blue driver's left. Now hold the left stick away and spin with the right stick. The robot spins **and** glides along the field in one smooth motion, and the pose follows it the whole way. In Chapter 30's Swerve tab you could only see the arrows turn. Now you can see where they take you.

Then try the difference between the two buttons. Drive somewhere, spin to a random heading, and stop. Press **Start**: the robot on the map snaps to face the red wall, and does not move. Press **Back**: it jumps home to the mark.

**The driver's map.** In Elastic, add the **Field** entry that `SmartDashboard.putData` published, as you did for the Explorer in Chapter 24. The same robot drives across a map the driver can see.

> **The simulator is too kind**
>
> Drive a big square in the simulator and return to where you began, and the pose will agree with you perfectly. Do not be impressed. The pretend wheels never slip, never wear down, and are exactly 2 inches across. In the simulator, the odometry **is** the truth: there is no pretend floor for it to disagree with. The simulator can tell you the code is right. Only the real floor can tell you the **numbers** are right, and that is the next section.

Commit:

```bash
git add .
git commit -m "Ch31: Pose estimator, field map, and the tape mark reset"
```

---

## 31.7 On the Floor: How Good Is the Belief?

All of Chapter 30's driving rules still hold (Section 30.9): a clear, taped area at least 4 meters on a side, a driver and a safety person with a finger over the space bar, everyone else behind the driver, learner speeds. You also need a tape measure, masking tape, and someone to write numbers down.

Set the Driver Station's **Team Station** to **Blue 1** for this whole section. On blue, "away from me" makes x go up, and the arithmetic stays simple.

**Make the mark.** Put the robot near your end of the area, facing away from you. Lay two strips of tape in an L that hugs the robot's **front left corner**. Whenever this section says "put the robot on the mark," that means its corner fits into the L, facing away. The L makes it possible to put the robot back in the same place, at the same angle, to within a few millimeters.

### Step 1: Signs first

Robot on the mark, disabled. Press **Back**. In AdvantageScope, watch `Drive/Pose` as numbers and on the 2D Field.

1. Enable, hold slow mode, and drive about a meter away. x goes from 8 to about 9, and y stays near 4.
2. Come back, and drive about a meter to your left. y goes from 4 to about 5, and x stays near 8.
3. Come back, and spin a quarter turn counterclockwise. x and y barely change. The heading goes to about 90.
4. Still facing left, drive away from you again. x goes up, just as in step 1, even though the wheels now point to the robot's right.

If those four are right, every sign in the chain is right.

| What you see | What it usually means |
|---|---|
| Driving away makes x go **down** | The alliance is red, or Back was pressed with the robot facing you |
| Away works, but left makes y go **down** | The driving would also be backward. Go back to Chapter 30's table |
| The robot drives correctly, but the pose hardly moves, or moves in a strange direction | One wheel's distance has the wrong sign or its CANcoder offset is wrong, so the four arrows cancel. Graph all four `DrivePositionMeters` while driving straight (Section 29.9) |
| Spinning in place makes x and y wander by many centimeters | One module's angle or place is wrong. Run Chapter 29's kinematics check, B |
| The robot is far off the field right after you deploy | Nobody pressed Back yet |

### Step 2: The real size of your wheels

Odometry turns wheel turns into meters with one number, `WHEEL_DIAMETER_METERS`. You got it from the fact sheet: 2 inches. But a wheel's tread wears down, and it squashes and sinks into carpet under the robot's weight. The diameter that matters is not the one calipers measure. It is the one the **floor** sees, called the **effective** diameter, and you find it by driving.

1. Robot on the mark. Press Back.
2. In slow mode, drive about 3 meters straight away from you, without turning. Speed up and slow down gently, so nothing slips. Disable.
3. Read x from the pose, and subtract 8. That is how far the robot **thinks** it went.
4. Measure with the tape: from the L to the same front left corner of the robot. That is how far it **really** went.
5. Do it three times, and average each column.

Then correct the diameter by the ratio:

```
new diameter = old diameter * (tape / pose)
```

Suppose the pose says 3.12 meters and the tape says 3.00. The new diameter is 2.0 × 3.00 / 3.12 = **1.92 inches**. That makes sense: the wheel is smaller than the code thought, so each turn covers less floor than the code gave it credit for.

Put your number in `DriveConstants`:

```java
    // Effective diameter, measured by driving 3 m on our carpet (Section 31.7). Calipers said 2.0 in.
    public static final double WHEEL_DIAMETER_METERS = Units.inchesToMeters(1.92);
```

Deploy, and drive the 3 meters again. The pose and the tape should now agree to within a couple of centimeters. If they do, write the number, the date, and the floor on the fact sheet, and commit it by itself:

```bash
git add .
git commit -m "Ch31: Measured effective wheel diameter, 1.92 in on shop carpet"
```

Chapter 29's computed constants pay off here. The circumference, the free speed, and the kV feedforward are all worked out from the diameter, so they all moved with it.

> **When the ratio is far from 1**
>
> A wheel that measures 1.92 instead of 2.0 is about 4% off, which is believable for wear and squash. A ratio like 0.85 or 1.2 is not. That is not a worn wheel. It is a wrong gear ratio, or a wheel that is not the size the fact sheet says. Do not hide it in the diameter. Go back to Section 29.9 and count ten wheel turns by hand. Chapter 27 told you this day would come: the "how we know" column is where you look first.

### Step 3: The square, again

Now the experiment from Chapter 14, on a bigger robot. Mark a **2 meter by 2 meter** square with small pieces of tape, starting from your L. One lap is 8 meters.

Each run goes the same way. Put the robot on the mark, press Back, and drive one lap: away, left, toward you, right. Then use slow mode to ease the corner back into the L, exactly as it started, and disable. The robot is really at (8.0, 4.0, 0°) again. Read what the pose **believes**.

The position error is the straight-line distance between belief and truth, and the drift per meter is that error divided by the distance driven:

```
error = Math.hypot(x - 8.0, y - 4.0)
drift per meter = error / 8.0
```

Do three kinds of lap, three times each:

| Lap | Pose x | Pose y | Pose heading | Error (cm) | Per meter (cm) |
|---|---|---|---|---|---|
| A. Smooth, no turning | | | | | |
| B. Smooth, spinning slowly the whole way | | | | | |
| C. Full stick, sharp corners, no turning | | | | | |

For lap B, undo the spin at the end, so the robot fits the L facing away again.

Now find your Explorer's drift per meter from Chapter 14's Practice 2, and put it next to these. Which robot keeps better track of itself? By how much? Before you decide it is all thanks to better parts, look at lap C. Most teams find that **how** the robot is driven matters as much as what it is made of: hard starts and stops make the wheels slip, and every slip is a small lie the pose keeps forever.

### Step 4: Fool it on purpose

Chapter 14 said odometry is a belief, not a fact. See it with your own eyes.

Put the robot on its **blocks**, wheels clear of everything. Press Back. Enable, and drive "away" for three seconds. On the map, the robot sails across the field. In the room, it has not moved at all.

Nothing is broken. Every wheel honestly reported what it did, and the math honestly added it up. Odometry has no way to know that the floor is missing. A robot pushed up against a wall with its wheels spinning has the same problem in a real match, and so does one that gets shoved sideways by a defender. This is why Chapter 34 exists.

### Step 5: Catch a slip in the log

You now have two independent measurements of how fast the robot is turning. The Pigeon measures it directly: `Drive/Gyro/YawVelocityDegreesPerSecond`. The wheels work it out: `RealOutputs` > `Drive` > `WheelTurnRateDegreesPerSecond`. Graph both on one Line Graph.

Drive gently, with some turning. The two lines lie nearly on top of each other. Now push the right stick hard from full left to full right. Look at the moment of the reversal: the lines may pull apart for an instant. For that moment, the wheels were not gripping the floor.

Neither line alone could tell you that. It takes two sensors that should agree, and a moment when they do not. Some top teams use a check like this to make the robot trust its wheels less while they are slipping.

### Where the drift comes from

Chapter 14 listed the culprits for the Explorer. Here is the Mini Swerve's version:

| Culprit | What it does to the pose | What helps |
|---|---|---|
| Wheel slip | Counts distance the robot never went | Smooth driving, current limits, good tread |
| Wrong wheel diameter | Every distance is off by the same percent | Step 2, repeated when the wheels wear |
| CANcoder offset a little off | That wheel's arrow points the wrong way, so the average leans | Careful calibration (Section 29.5) |
| Gyro drift | Slowly turns the whole path | Small on a Pigeon 2. Press Start, or use a camera |
| Looking only every 20 ms | The wheel's angle can change between looks | Read the sensors more often (below) |
| Getting hit, or driving over a bump | Moves the robot without turning the wheels | Only a camera can fix it |

> **Reading faster than the code runs**
>
> The estimator sees each wheel fifty times a second. If a wheel swings around quickly between two looks, "it rolled 1 centimeter, pointing where it points now" is only partly true. AdvantageKit's swerve template takes on this problem by reading the wheels and the gyro much more often than the main loop runs, on a separate thread, and giving the estimator every reading. It is called **high-frequency odometry**. At learner speeds, on a small robot, you will not notice the difference, so this book keeps the simple version. When you read a top team's code and find an "odometry thread," now you know what it is for.

---

## 31.8 Tests: Seven More

Your old tests already prove the heading still works. These seven cover what is new: four on the whole `Drive`, and three on the math from Sections 31.2 and 31.4.

First, the pretend module needs a pretend distance. In `FakeModuleIO`, add a field, and one line at the end of `updateInputs`:

```java
    // How far the pretend wheel has rolled, in meters. A test changes it to "drive" the robot.
    double driveMeters = 0.0;
```

```java
        inputs.drivePositionMeters = driveMeters;
```

### The whole drive

Add these to `DriveTest`, with an import for `edu.wpi.first.math.geometry.Pose2d`:

```java
    @Test
    void wheelsThatCountedBeforeTheFirstLoopDoNotMoveTheRobot() {
        FakeModuleIO[] ios = {new FakeModuleIO(), new FakeModuleIO(), new FakeModuleIO(), new FakeModuleIO()};
        for (FakeModuleIO io : ios) {
            io.driveMeters = 12.3;   // rolled this far before our code started
        }
        Drive drive = new Drive(new FakeGyroIO(), ios[0], ios[1], ios[2], ios[3]);

        drive.periodic();
        assertEquals(0.0, drive.getPose().getX(), 1e-9);

        for (FakeModuleIO io : ios) {
            io.driveMeters = 12.4;   // now it really drives 0.1 m forward
        }
        drive.periodic();
        assertEquals(0.1, drive.getPose().getX(), 1e-9);
        assertEquals(0.0, drive.getPose().getY(), 1e-9);
    }

    @Test
    void resettingTheHeadingKeepsThePlace() {
        FakeGyroIO gyro = new FakeGyroIO();
        Drive drive = new Drive(gyro, new FakeModuleIO(), new FakeModuleIO(), new FakeModuleIO(), new FakeModuleIO());
        gyro.yawDegrees = 37.0;
        drive.periodic();
        drive.resetPose(new Pose2d(8.0, 4.0, Rotation2d.kZero));

        drive.resetHeading(Rotation2d.k180deg);
        drive.periodic();

        assertEquals(8.0, drive.getPose().getX(), 1e-9);
        assertEquals(4.0, drive.getPose().getY(), 1e-9);
        assertEquals(180.0, Math.abs(drive.getHeading().getDegrees()), 1e-6);
    }

    @Test
    void facingLeftAndDrivingAwayMovesThePoseAlongTheField() {
        FakeGyroIO gyro = new FakeGyroIO();
        gyro.yawDegrees = 90.0;   // facing a blue driver's left
        Drive drive = new Drive(gyro, new ModuleIOSim(), new ModuleIOSim(), new ModuleIOSim(), new ModuleIOSim());

        for (int loop = 0; loop < 50; loop++) {   // one second at 0.5 m/s, away from a blue driver
            drive.periodic();
            drive.runFieldRelative(new ChassisSpeeds(0.5, 0.0, 0.0));
        }

        // A little under half a meter along +x: the wheels took a moment to steer and speed up.
        Pose2d pose = drive.getPose();
        assertTrue(pose.getX() > 0.40 && pose.getX() < 0.50, "drove about half a meter, measured " + pose);
        assertEquals(0.0, pose.getY(), 0.02);
    }

    @Test
    void drivingWhileSpinningStaysNearTheLine() {
        Drive drive = new Drive(new GyroIO() {}, new ModuleIOSim(), new ModuleIOSim(), new ModuleIOSim(), new ModuleIOSim());

        for (int loop = 0; loop < 150; loop++) {   // three seconds, spinning all the way
            drive.periodic();
            drive.runFieldRelative(new ChassisSpeeds(1.0, 0.0, 1.5));
        }

        Pose2d pose = drive.getPose();
        assertTrue(pose.getX() > 2.7, "drove about three meters, measured " + pose);
        assertEquals(0.0, pose.getY(), 0.055);   // without discretize, it misses by about 0.08
    }
```

- **The first test** is the "first loop is special" trap. Four wheels that have already counted 12.3 meters must not move the robot. Then they roll 0.1 meters more, and the pose must move by exactly that.
- **The second** protects the difference between Start and Back. If someone changes `resetHeading` to use `resetPose` with a zero position, the driver's Start button would quietly send the robot to the blue corner. (The heading is compared with `Math.abs` because 180 and -180 degrees are the same direction, and rounding decides which one you get.)
- **The third** goes all the way around: field speeds in, robot speeds, four pretend modules facing left, wheel distances, and a field pose out. It has to come back along **x**, not y.
- **The fourth** is the one Chapter 30 could not write.

### The test Chapter 30 was missing

Chapter 30 added `discretize`, the line that keeps a spinning robot on course. But if somebody deleted it, all 31 tests would still have passed, because no test could see **where** the robot ended up. The only thing guarding that line was a strip of tape on the floor.

Now there is a pose. `drivingWhileSpinningStaysNearTheLine` drives for three seconds at 1 meter per second while spinning, and asks how far the robot strayed. In the simulator, the answer is about 3.5 centimeters. (Not zero, because the pretend motors take a moment to respond, and `discretize` does not know about that.) Without `discretize`, it is about 8.

Prove it. In `Drive.runVelocity`, change `kinematics.toSwerveModuleStates(discreteSpeeds)` to `kinematics.toSwerveModuleStates(speeds)`, and run the tests. That test fails, and only that one. Put it back.

### The math

Create `src/test/java/frc/robot/subsystems/drive/PoseMathTest.java`. Nothing here needs a robot or a simulator:

```java
package frc.robot.subsystems.drive;

import static org.junit.jupiter.api.Assertions.assertEquals;

import edu.wpi.first.math.VecBuilder;
import edu.wpi.first.math.estimator.SwerveDrivePoseEstimator;
import edu.wpi.first.math.geometry.Pose2d;
import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.math.geometry.Twist2d;
import edu.wpi.first.math.kinematics.SwerveDriveKinematics;
import edu.wpi.first.math.kinematics.SwerveModulePosition;
import org.junit.jupiter.api.Test;

/** The odometry and the blending from Chapter 31, checked against the hand math. No robot, no HAL. */
class PoseMathTest {
    private final SwerveDriveKinematics kinematics = DriveConstants.createKinematics();

    /** Four wheels that all point straight ahead and have all rolled this far. */
    private static SwerveModulePosition[] allRolled(double meters) {
        return new SwerveModulePosition[] {
            new SwerveModulePosition(meters, Rotation2d.kZero),
            new SwerveModulePosition(meters, Rotation2d.kZero),
            new SwerveModulePosition(meters, Rotation2d.kZero),
            new SwerveModulePosition(meters, Rotation2d.kZero)
        };
    }

    /** An estimator that starts at the origin, with WPILib's default trust (Section 31.4). */
    private SwerveDrivePoseEstimator makeEstimator() {
        return new SwerveDrivePoseEstimator(
            kinematics, Rotation2d.kZero, allRolled(0.0), Pose2d.kZero,
            VecBuilder.fill(0.1, 0.1, 0.1), VecBuilder.fill(0.9, 0.9, 0.9));
    }

    @Test
    void oneSlippingWheelMovesTheAnswerByAQuarter() {
        SwerveModulePosition[] slipped = allRolled(0.0);
        slipped[0].distanceMeters = 0.04;   // the front left wheel spun 4 cm on its own

        Twist2d moved = kinematics.toTwist2d(allRolled(0.0), slipped);

        assertEquals(0.01, moved.dx, 1e-9);
        assertEquals(0.0, moved.dy, 1e-9);
    }

    @Test
    void oneCameraAnswerPullsThePoseATenthOfTheWay() {
        SwerveDrivePoseEstimator estimator = makeEstimator();
        estimator.updateWithTime(1.0, Rotation2d.kZero, allRolled(0.0));

        // The camera says we are 1 m further along than the wheels do.
        estimator.addVisionMeasurement(new Pose2d(1.0, 0.0, Rotation2d.kZero), 1.0);

        assertEquals(0.1, estimator.getEstimatedPosition().getX(), 1e-9);
    }

    @Test
    void aLateAnswerIsComparedWithWhereTheRobotWas() {
        SwerveDrivePoseEstimator estimator = makeEstimator();
        for (int loop = 0; loop <= 50; loop++) {   // one second at 1 m/s
            estimator.updateWithTime(loop * 0.02, Rotation2d.kZero, allRolled(loop * 0.02));
        }

        // A picture taken at 0.9 s, when the robot really was at 0.9 m. It agrees, so nothing should move.
        estimator.addVisionMeasurement(new Pose2d(0.9, 0.0, Rotation2d.kZero), 0.9);

        assertEquals(1.0, estimator.getEstimatedPosition().getX(), 1e-6);
    }
}
```

- **The first** is Example 3 from Section 31.2: a 4 centimeter lie from one wheel, and a 1 centimeter mistake in the answer.
- **The second** is Section 31.4's fraction. The camera says 1 meter, and the pose moves to 0.1. This is the only camera in the chapter, and it is made of nothing but a `Pose2d`. Notice `updateWithTime`: it is `update` with a clock you control, so the test can say exactly when everything happened.
- **The third** is the late camera. The picture is a tenth of a second old and correct, so the pose must not move. Change its timestamp from `0.9` to `1.0`, as if the camera had claimed the picture was brand new, and the test fails with 0.99: the estimator was pulled backward by a camera that was telling the truth.

Run the tests: **38 tests, all green** (Chapter 30's 31, four more in `DriveTest`, and three in `PoseMathTest`).

Commit and push:

```bash
git add .
git commit -m "Ch31: Tests for the pose, the resets, and the camera blending"
git push -u origin swerve-odometry
```

Open a pull request into `main`. The reviewer checks: `headingOffset` is gone from `Drive`, with nothing left that uses it; Start calls `resetHeading` and Back calls `resetPose`; the wheel diameter's comment says how it was measured; the controls table has the new row; the check on GitHub is green.

---

## 31.9 What You Built

- **Swerve odometry**: four wheel distances and four angles in, one small robot move out, turned by the Pigeon's heading and added to a pose on the field.
- **A pose estimator** in `Drive`, which behaves like plain odometry today and is ready to be corrected by a camera in Chapter 34.
- **One home for "where are we?"**: `getPose()` has the place and the heading, `getHeading()` reads from it, and Chapter 30's offset is gone.
- **Two honest resets**: Start fixes the heading and keeps the place. Back puts the robot on the tape mark. Neither touches a sensor.
- **A map** in AdvantageScope for you, and in Elastic for the driver.
- **Numbers from your own floor**: an effective wheel diameter, and a drift per meter next to the Explorer's.
- **Thirty-eight tests**, one of them guarding a line from the last chapter that nothing guarded before.

> **What comes next**
>
> The robot knows where it is. It knows how to move in any direction, on the field, at any speed you ask for. Put those together, and it can go somewhere **by itself**. In Chapter 32, you will draw a path on a picture of the field, and the Mini Swerve will drive it, comparing its pose with the path fifty times a second and closing the gap.

---

## Chapter Summary

> **What you learned in Chapter 31**
>
> * A swerve robot can move without facing where it goes, so its **odometry** needs each wheel's rolled distance **and** its angle: a `SwerveModulePosition`, not a `SwerveModuleState`.
> * Each loop, every wheel makes a small arrow. On a robot with evenly placed wheels, the **average of the four arrows** is how the robot moved, because the spinning parts cancel. Rotate it by **plus** the heading and add it to the pose. One wheel that slips moves the answer by only a quarter of its lie.
> * Odometry adds up **distances**, not speeds, so a slow loop loses nothing. It works on changes, so the **first loop** must only say "count from here."
> * A **pose estimator** is odometry that can also listen to a camera. Its **standard deviations** say how far off each source tends to be, and each camera answer pulls the pose by `wheels / (wheels + camera)`: 10% with WPILib's defaults. Timestamps let it compare a late picture with where the robot **was**.
> * New Java: in **`Matrix<N3, N1>`**, the type arguments are **sizes**. `VecBuilder.fill` makes one, and giving it the wrong number of values is a compile error instead of a crash. The compiler still cannot check order or units.
> * The simulator proves the code. Only the floor proves the numbers: the **effective wheel diameter** comes from driving a measured distance, and **drift per meter** from a square that should close.
> * Odometry is a belief. On blocks, against a wall, or after a hit, the wheels tell the truth and the pose is still wrong.

---

## Exercises

### Practice

**1. Three loops by hand.** The pose starts at (8.000, 4.000), and all four wheels do the same thing in each loop. Work out the robot's move in its own frame, turn it by the heading, and fill in the pose after each loop.

| Loop | Each wheel rolls | Each wheel points | Heading | x after | y after |
|---|---|---|---|---|---|
| 1 | 0.020 m | 0° | 0° | | |
| 2 | 0.020 m | 90° | 0° | | |
| 3 | -0.020 m | 180° | 90° | | |

Then write it as a test in `PoseMathTest`: make an estimator that starts at (8, 4) with a heading of 0, call `updateWithTime` three times, and check the pose after each. Two warnings. The estimator wants each wheel's **total** distance, not the distance it rolled this loop. And between loops 2 and 3 the heading jumps from 0 to 90 degrees, so WPILib will draw an arc. Does its answer for loop 3 match yours? Why not?

**2. Choose the trust.** For each row, work out the pull, and the pose's x after one camera answer.

| Wheels | Camera | Pose x | Camera x | Pull | New x |
|---|---|---|---|---|---|
| 0.1 | 0.9 | 3.00 | 3.50 | | |
| 0.1 | 0.1 | 3.00 | 3.50 | | |
| 0.05 | 0.45 | 3.00 | 3.50 | | |
| 0.1 | 2.4 | 3.00 | 3.50 | | |

Two of the rows give the same answer. Which two, and why? Then: a camera sees a tag from 1 meter away, and another from 6 meters. Which one should get the bigger standard deviation?

**3. Will it compile?** Decide first, then check. For each line that does not compile, read the error aloud with the sizes in words.

```java
Matrix<N3, N1> a = VecBuilder.fill(0.1, 0.1, 0.1);
Matrix<N2, N1> b = VecBuilder.fill(0.1, 0.1, 0.1);
Vector<N3> c = VecBuilder.fill(1.0, 2.0, 3.0);
Matrix<N3, N1> d = c;
Matrix<N3, N1> e = a.plus(c);
Matrix<N3, N1> f = a.plus(VecBuilder.fill(1.0, 2.0));
Matrix<N3, N1> g = VecBuilder.fill(0.1, 0.1, 90.0);
```

One of these compiles and is still almost certainly a mistake. Which one?

**4. Measure the wheels by spinning.** AdvantageKit's swerve template finds the wheel size without a tape measure. Spin the robot in place, and let the Pigeon say how far it turned. When the robot turns through an angle, each wheel rolls along a circle around the robot's center, so it covers `distance = angle in radians * distance from the center to the wheel`. For the Mini Swerve, the center-to-wheel distance is about 0.278 meters (Section 29.2).

1. How far should each wheel roll in ten full turns? (Ten turns is 20π radians. You should get about 17.5 meters.)
2. On the floor, note the yaw and all four `DrivePositionMeters`. Spin slowly for about ten turns, and stop. Note them again.
3. Use the change in yaw to work out how far each wheel **should** have rolled, and average how far the four **say** they rolled (ignore the signs).
4. Work out a diameter with Section 31.7's ratio. Does it agree with the one you got from the tape? Which do you trust more, and why?

**5. Distance driven.** Add a `Drive/DistanceDrivenMeters` output: the total length of the robot's path since the program started, not how far it is from the start. (Hint: every loop, add `getPose().getTranslation().getDistance(previous translation)`.) What goes wrong when someone presses Back? Fix it.

**6. Drive home.** In the simulator, write a command that drives the robot back to the tape mark by itself while a button is held. Make two `PIDController`s (Chapter 15), one for x and one for y, each comparing the pose with `TAPE_MARK` and answering with a field speed. Start with a kP of 2.0, clamp each answer to 0.5 meters per second, and pass both to `drive.runFieldRelative` with zero spin. Drive off somewhere, hold the button, and watch the map. This is the seed of Chapter 32. Do not try it on the real robot until a mentor has read it: for the first time, the robot would be choosing where to go.

### Build (Mini Swerve)

Give the Mini Swerve a pose, and find out how good it is.

1. On branch `swerve-odometry`, add `Module.getPosition()` and the trust numbers (Section 31.6, Steps 1 and 2).
2. Put the pose estimator into `Drive`, take `headingOffset` out, and check that Chapter 30's 31 tests still pass (Step 3).
3. Add `TAPE_MARK`, the Back button, and its row in the controls table (Step 4).
4. Simulate: drive across the 2D Field in AdvantageScope and the Field in Elastic. Try Start and Back, and say out loud what each one changes (Step 5). Commit.
5. Write the seven new tests: **38 tests, all green**. Take out `discretize`, watch exactly one test fail, and put it back (Section 31.8).
6. On the floor: make the L-shaped mark, check the signs, and measure the effective wheel diameter. Commit it by itself (Section 31.7, Steps 1 and 2).
7. Drive the square nine times, three of each kind. Fill in the table on the fact sheet, with the Explorer's drift per meter from Chapter 14 beside it (Step 3).
8. Fool the odometry on blocks, and look for a slip in the log (Steps 4 and 5).
9. Push, open the pull request, have a teammate review it against Section 31.8's checklist, wait for green, and merge.

When a gentle 8 meter lap closes to within a few centimeters, your wheel diameter was measured and not guessed, and GitHub shows 38 green tests, the Mini Swerve is ready for Chapter 32.

> **Checkpoint**
>
> Stuck, or did the build stop working and you cannot find why? Ask your mentor for the **Chapter 31 checkpoint**: a known-good copy of the project at the end of this chapter. Do not copy it over your work. Compare it with yours, file by file (in VS Code, right-click a file and choose **Select for Compare**, then right-click yours and choose **Compare with Selected**), find the difference, and fix your own code. Then commit as usual.

### Reflect

Answer in 2 to 3 sentences each, and add your answers to `reflections.md`:

1. The Explorer's odometry needed two distances and a heading. The Mini Swerve's needs four distances, four angles, and a heading. Why are the angles necessary?
2. Explain in your own words why averaging the four wheels' arrows makes the spin disappear. Would it still work if one wheel were mounted much further from the center than the others?
3. Your code stalls for a tenth of a second while the robot drives. What happens to the pose if odometry adds up distances? What would happen if it added up speed times 0.02?
4. On blocks, the pose drove across the field while the robot stood still. Which part of the system made a mistake: the encoders, the math, or something else?
5. A teammate says, "The camera knows where we really are, so let us set its standard deviation to 0.01 and get rid of the drift at once." What would the robot's pose look like on the map?
6. Your laps with sharp corners drifted more than the smooth ones. What does that suggest about how an autonomous path should be driven?

If any answer feels shaky, re-read Sections 31.2 to 31.4 and 31.7.

### Git

On the `swerve-odometry` branch, one commit per idea:

```bash
git add .
git commit -m "Ch31: Pose estimator, field map, and the tape mark reset"
git add .
git commit -m "Ch31: Tests for the pose, the resets, and the camera blending"
git add .
git commit -m "Ch31: Measured effective wheel diameter, 1.92 in on shop carpet"
git push -u origin swerve-odometry
```

The wheel diameter gets its own commit because it is a **measurement**, not a change to how the code works. Next month, when the tread has worn down and somebody measures it again, `git log` will show a neat history: every value, when it was measured, and on what floor. Use your own number in the message.

### Collab: Read the Log, Draw the Path

Work in two pairs. This is Chapter 14's Pose Detective, with a bigger robot and a better tool.

1. **Pair A** makes up a secret path that fits inside your area: four or five moves, at least one of them sideways, and at least one with the robot spinning. They put the robot on the mark, press Back, drive it, and save the log. Pair B leaves the room.
2. **Pair B** gets only the log. Using the 2D Field, the pose, and the timeline, they lay the path out on the real floor with tape, starting from the L.
3. **Pair A** drives the path again, along Pair B's tape. How close did they get?
4. Swap, and do it again. This time the driving pair must include one moment where the wheels slip on purpose (a hard reversal is enough). Can the other pair find it? Which graph gave it away?

Write down, as a team, the one thing that was hardest to work out from the log, and what you could add to the log to make it easier next time. Then add it, in a pull request.

### Explore

- Read WPILib's **Pose Estimators** page. It describes the standard deviations this chapter used. What does it say about choosing them?
- Open AdvantageKit's **TalonFX Swerve** template and find `Drive.periodic()`. Find the line that calls `updateWithTime`, the loop around it, and the array of timestamps it uses. How many times per robot loop does it update the pose? Compare it with your `updatePose()`: which parts can you recognize?
- Find `addVisionMeasurement` in the same file. It is only a few lines long. Who do you think will call it, in Chapter 34?
- Watch an autonomous routine from a top FRC team, ideally one that crosses the field and comes back. Where would you expect their odometry to pick up the most error? Can you spot a moment when the robot is probably looking at an AprilTag to correct itself?

---

> **Additional Resources**
>
> * **WPILib Swerve Drive Odometry**: [docs.wpilib.org](https://docs.wpilib.org/en/stable/docs/software/kinematics-and-odometry/swerve-drive-odometry.html) the official guide to swerve odometry, module positions, and resetting the pose
> * **WPILib Pose Estimators**: [docs.wpilib.org](https://docs.wpilib.org/en/stable/docs/software/advanced-controls/state-space/state-space-pose-estimators.html) how the pose estimators blend wheels, gyro, and vision, and what the standard deviations mean
> * **`SwerveDrivePoseEstimator` Javadoc**: [github.wpilib.org](https://github.wpilib.org/allwpilib/docs/release/java/edu/wpi/first/math/estimator/SwerveDrivePoseEstimator.html) every constructor and method, including the resets and `addVisionMeasurement`
> * **AdvantageScope 2D Field**: [docs.advantagescope.org](https://docs.advantagescope.org/tab-reference/2d-field) everything the field tab can draw, and how to follow the robot with the camera
> * **AdvantageKit TalonFX Swerve template**: [docs.advantagekit.org](https://docs.advantagekit.org/getting-started/template-projects/talonfx-swerve-template) a competition swerve drive with high-frequency odometry and an automatic wheel radius measurement

---

*Next up, Chapter 32: Path Following with PathPlanner. You draw a path on a picture of the field, and the Mini Swerve uses its new pose to drive it by itself.*

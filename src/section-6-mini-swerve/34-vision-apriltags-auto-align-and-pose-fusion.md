# Chapter 34: Vision: AprilTags, Auto-Align, and Pose Fusion

In Chapter 33, you taught the Mini Swerve's motors to do exactly what they are told. The robot rolls at the speed you ask for, and it stays close to its path.

And it still believes everything you say. In Chapter 32, you put it down 20 centimeters away from the tape mark, on purpose. It drove a beautiful path and came back to the wrong spot, and its log said that everything was perfect. Nothing on the robot could have known better. Its wheels count, its gyro turns, and neither of them has ever seen the floor of your shop.

In this chapter, you give the robot eyes. You will bolt on a camera, and the camera will look for **AprilTags**: printed squares, a bit like QR codes, whose places on the field are known to the millimeter. From one look at one tag, the robot can work out where it is standing. Then you will blend that answer into the pose from Chapter 31, through the door that you left open for it.

By the end of this chapter, your team will have:

- a robot pose worked out **by hand** from one tag,
- a Limelight behind an IO layer, and a pretend one for the simulator,
- a `Vision` subsystem that throws out impossible answers, and trusts the rest by the right amount,
- a robot that starts in the wrong place, notices, and comes home anyway,
- a button that lines the robot up with a tag,
- three branches, written by three people, merged into one,
- and sixty-nine green tests.

On the Java side, you will write a functional interface of your own, and meet a list that grows.

This is the last chapter of the Mini Swerve, and it is a team chapter. Three people write three parts at the same time.

> **Read this before anyone enables**
>
> There are two new ways for this robot to surprise you. It can drive **toward a wall** by itself, because that is where the tag is. And its pose can now **change without the robot moving**, so an autonomous routine may turn or slide in a direction that you did not expect. The rules for the real robot are in Section 34.9. Until your team gets there, everything happens in the simulator.

> **How to split this chapter**
>
> Five meetings.
>
> | Meeting | Sections | Where | Ends with |
> |---|---|---|---|
> | 1 | 34.1 to 34.5 | Anywhere: hand math and Java, no robot | Your worked examples in `reflections.md` |
> | 2 | 34.6, with its tests from 34.10 | Three laptops | Three branches, each one green by itself |
> | 3 | 34.7 and 34.8 | One laptop, then the simulator | One branch with 69 green tests |
> | 4 | 34.9, Steps 1 to 5 | The robot, disabled | A camera that agrees with your tape measure |
> | 5 | 34.9, Steps 6 to 8 | The floor | The before and after table |

---

## 34.1 One Look

Everything the robot knows about its place comes from adding up small moves. Section 31.4 told you why that can never be fixed from the inside: each loop adds a tiny error, and nothing takes one out.

There are really two problems, and they are different:

| | The start is wrong | The wheels are wrong |
|---|---|---|
| Example | Somebody put the robot down 20 cm off the mark | Worn wheels count 1.00 m for every 0.96 m |
| When it happens | Once, before the match | All the time, a bit more with every meter |
| Can better wheels fix it? | No | A little |
| Can better gains fix it? | No | No |

A camera fixes both, because it does not add anything up. Each picture is a fresh start. It does not matter where the robot was a second ago, or how it got here.

Here is what you are going to build, in numbers. We drove Chapter 32's paths in the simulator, with pretend wheels that are 4 percent worn, once without the camera and once with it. The table shows how far the robot **really** was from where it should have stopped:

| Run | Camera off | Camera on |
|---|---|---|
| `Straight Out`, 2 meters | 7 cm | under 1 cm |
| `Out And Back`, started on the mark | under 1 cm | under 1 cm |
| `Out And Back`, started 20 cm off the mark | 20 cm | under 1 cm |

These are simulator numbers. Yours will be worse, and you will measure them in Section 34.9. But look at the **shape** of the table.

> **Check yourself**
>
> In the second row, the wheels are just as worn as in the first, and the camera is off. Why is the robot nearly perfect anyway? (Answer at the end of this section.)

So why not throw the wheels away and use only the camera? Because a camera has its own problems. It sees nothing when it is pointed at an empty wall. Its answers are late, and they jump around. The wheels are smooth, quick, and always there, and they are slowly wrong. The camera is jumpy, late, and sometimes blind, and it never drifts. Each one is good at exactly what the other is bad at. That is the best reason to blend two sensors.

> **Answer**
>
> `Out And Back` ends where it began. On the way out, the robot goes 4 percent less far than it believes. On the way back, the same thing happens in the other direction, and the two mistakes cancel. A round trip hides worn wheels. That is why a fair test of odometry needs a path that ends somewhere else, and a tape measure.

---

## 34.2 What a Tag Tells You

An **AprilTag** is a black square with a pattern of smaller squares inside it. The pattern is a number, the tag's **ID**. FRC uses a family of patterns called **36h11**, and the black square of an FRC tag is 6.5 inches wide, or 165.1 millimeters.

The tag itself knows nothing about the field. All it says is "I am number 4." The rest comes from a **map**: a list of every tag's place on the field, the same for every team. WPILib has one for each season. On the map for the 2026 field, number 4 is at:

| | Tag 4 |
|---|---|
| x | 11.31 m |
| y | 4.04 m |
| Height of its center | 1.12 m |
| Faces | 180 degrees: toward the blue wall |

Now look at Chapter 31's tape mark. You pretended that it is at (8.0, 4.0). A robot on the mark, facing away from a blue driver, has tag 4 almost straight in front of it, 3.31 meters away. We will use that. In Section 34.9, you will hang a real tag 4 in that spot, and your shop floor becomes a true piece of an FRC field.

> **Why the 2026 field?**
>
> This book uses WPILib 2026, so it uses that season's map. When your team moves to a newer season, the map changes and the tags move. The code does not care. It is one word in `VisionConstants`.

### From a tag to a pose, by hand

The camera measures how big the tag looks in the picture, and how it is stretched. From that, it works out where the tag is, **seen from the robot**: so far ahead, so far to the left. You want the opposite: where the robot is, seen from the field.

**Example 1.** The robot's heading is 0. The camera says that tag 4 is 2.00 meters ahead of the robot's center, and 0.50 meters to its left. Where is the robot?

With heading 0, "ahead" is +x and "left" is +y. The tag is the robot's place plus that arrow, so the robot's place is the tag **minus** the arrow:

```
x = 11.31 - 2.00 = 9.31
y =  4.04 - 0.50 = 3.54
```

**Example 2.** The camera says the same thing, 2.00 ahead and 0.50 left, but the robot's heading is 30 degrees. Now "ahead" is not +x. First turn the arrow into field directions, as you did in Section 31.2:

```
arrow x = 2.00 × cos 30 - 0.50 × sin 30 = 1.73 - 0.25 = 1.48
arrow y = 2.00 × sin 30 + 0.50 × cos 30 = 1.00 + 0.43 = 1.43
```

And then subtract:

```
x = 11.31 - 1.48 = 9.83
y =  4.04 - 1.43 = 2.61
```

The camera's words were the same. The place is more than a meter away from the first one. To know where you are, you need to know the tag's place, the arrow to the tag, **and which way you are facing**.

> **Check yourself**
>
> The robot's heading is 0. Tag 4 is 1.20 meters straight ahead, and not to the left or right at all. Where is the robot? (Answer at the end of this section.)

### Can the camera find the heading too?

In theory, yes. A square seen from the side looks like a trapezoid, and from its shape you can work out the angle. In practice, that is hard to do from one tag. From far away, a square that is turned a little to the left and one that is turned a little to the right look almost the same: a few pixels decide. Now and then, the camera picks the wrong one. This is called **pose ambiguity**, and it makes a robot's pose flip back and forth between two places.

With two or more tags in the picture, the problem mostly goes away. But you cannot count on two tags. There is a better trick, and it is the subject of the next section.

> **Answer**
>
> (11.31 - 1.20, 4.04 - 0) = **(10.11, 4.04)**. Remember this one. In Section 34.6, it becomes the goal of your align button.

---

## 34.3 The Camera Trusts Your Heading

You already own something that is very good at headings: the Pigeon 2. It drifts slowly, but from one second to the next it is far better than any camera.

So do not ask the camera for the heading. **Tell** it. Your code sends the robot's heading to the camera, and the camera uses it to work out x and y. With the heading known, there is only one place that fits the picture, and the ambiguity is gone, even with a single tag. Limelight calls its version of this **MegaTag2**.

Every good trick has a price, and here it is: **if you tell the camera a wrong heading, it gives you a wrong place.**

How wrong? Look at Example 2 again. The arrow to the tag gets turned by the heading. Turn it by a few degrees too much, and the robot's place swings around the tag, like a ball on a string. The string is the distance to the tag:

```
error = distance × heading error in radians
```

On the mark, the tag is 3.31 meters away. If the heading is off by 10 degrees, which is 0.175 radians:

```
error = 3.31 × 0.175 = 0.58 meters
```

More than half a meter, and the camera will say it with confidence, 25 times a second.

| Heading is off by | At 1 m from the tag | At 3.31 m from the tag |
|---|---|---|
| 1 degree | 2 cm | 6 cm |
| 3 degrees | 5 cm | 17 cm |
| 10 degrees | 17 cm | 58 cm |

So **Start** is more important than ever. In Chapter 30, a robot whose heading was off drove at a slant, and the driver noticed. Now, it also gets its place wrong. "Line up. Start. Then enable" is still the first habit of the day.

### Do not ask for your own answer back

The camera's answer is a whole pose: x, y, and a heading. Where did it get the heading? From you, a few milliseconds ago.

If you blend that heading into your pose, you are asking yourself for advice and taking it seriously. It has nothing new in it, and it is a little old. So we will tell the pose estimator that the camera is **infinitely unsure** about the heading. Section 31.4's fraction then says:

```
pull = 0.1 / (0.1 + infinity) = 0
```

The camera pulls x and y. It never pulls the heading. Java has a number for this, `Double.POSITIVE_INFINITY`, and the arithmetic really works.

> **Check yourself**
>
> Your robot stands still on the mark, and you know that it is on the mark. The camera keeps saying (8.05, 4.55). There is no other tag in the shop. What would you check first? (Answer below.)

> **Sensors that need each other**
>
> This is a new kind of teamwork. In Chapter 31, the wheels and the gyro each brought their own part. Here, the gyro's answer goes **into** the camera, and the camera's answer goes into the pose. When you chase a bug in a system like this, follow the arrows backward. A camera that is "wrong by half a meter" is often a gyro that was never told where zero is.

> **Answer**
>
> The heading. The answer is off by half a meter **sideways**, while the tag is straight ahead, and that is what a ball on a string does. 0.55 / 3.31 is about 0.17 radians, or 10 degrees. Line the robot up, press Start, and look again.

---

## 34.4 Which Answers to Believe

A camera never says "I do not know." It sends an answer with every picture, and some of them are nonsense. Before an answer may touch the pose, it has to pass two questions.

### Question 1: can this be right?

Three kinds of answers cannot:

| The answer | Why it cannot be right | We call it |
|---|---|---|
| Built on zero tags | There was nothing to see. A Limelight sends zeros, which would mean "you are in the blue corner" | `NO_TAG` |
| Outside the field | The robot is on the field. Something was misread | `OFF_THE_FIELD` |
| Taken while spinning very fast | The picture is a bit old, so the heading that went with it has already changed | `SPINNING` |

The limit for the third one is 360 degrees per second, from the example in Limelight's documentation. Your learner limit from Chapter 30 is half of that, so you will not see this rule at work until you raise it.

Everything else is `ACCEPTED`. We do **not** have a rule like "refuse an answer that is far away from where we think we are." It sounds sensible. But the one time when the camera is right and far from your pose is when your pose is wrong, and that is exactly when you need it.

### Question 2: how much?

In Section 31.4, the pull was wheels / (wheels + camera), and the camera's number was a fixed 0.9. It is time to choose an honest one.

Think about what the camera sees. A tag that is twice as far away looks half as wide **and** half as tall, so it covers only a quarter of the pixels. Everything the camera knows comes from those pixels. That is why many teams, and AdvantageKit's vision template, let the standard deviation grow with the distance **squared**:

```
standard deviation = 0.1 × distance × distance / number of tags
```

The 0.1 is what we expect at one meter, with one tag. Let us see what it does, with 0.1 for the wheels as before:

| Tags | Distance | Standard deviation | Pull for each picture |
|---|---|---|---|
| 1 | 1 m | 0.1 | 0.1 / 0.2 = 50% |
| 1 | 2 m | 0.4 | 0.1 / 0.5 = 20% |
| 1 | 3 m | 0.9 | 0.1 / 1.0 = 10% |
| 1 | 5 m | 2.5 | 0.1 / 2.6 = 4% |
| 2 | 3 m | 0.45 | 0.1 / 0.55 = 18% |

Close to a tag, the robot listens hard. Across the field, it only nods politely. At 3 meters, you get back the 0.9 that you typed in Chapter 31.

Even 10 percent is not weak, because the camera asks again and again. At 25 pictures a second, 90 percent of a mistake is left after one picture, 0.9 × 0.9 = 81 percent after two, and about 7 percent after a whole second.

> **Check yourself**
>
> The pose says x = 8.00. The camera sees one tag, 2 meters away, and says x = 8.30. What does the pose say after one picture? After two, if the camera repeats itself? (Answer below.)

> **Is 0.1 the right number?**
>
> It is a starting point, and we have tried it only in the simulator. Too small, and the pose shakes along with every picture. Too big, and the robot takes seconds to notice that it is in the wrong place. In Practice 6, you will try three values on the same log, with replay, without driving once.

> **Answer**
>
> The standard deviation is 0.4, so the pull is 20 percent. The first picture moves the pose by 0.2 × 0.30 = 0.06, to **8.06**. The gap is now 0.24, and 20 percent of that is 0.048, so the second one moves it to about **8.11**.

---

## 34.5 New Java: A Listener of Your Own

`Vision` will find good answers, and `Drive` owns the pose. How does an answer get from one to the other?

The simple way is to hand the whole drive to the camera code: `new Vision(io, drive)`. It works. But now the class that looks at tags can also turn the wheels, and a test of the camera rules has to build four swerve modules first. `Vision` does not need a drive. It needs **somebody who listens**.

You have solved this before, from the other side. PathPlanner does not know what a `Drive` is. In Chapter 32, you gave it method references: a `Supplier<Pose2d>` to ask, and a `Consumer<ChassisSpeeds>` to tell. Those are **functional interfaces**: interfaces with exactly one method to fill in (Chapter 19).

What would the listener's method look like? It has to receive a pose, a time, and a standard deviation. That is three values. Java's `Consumer` takes one, `BiConsumer` takes two, and there is no ready-made interface for three. So write one:

```java
@FunctionalInterface
public interface PoseListener {
    void accept(Pose2d pose, double timestampSeconds, double stdDevMeters);
}
```

That is all. It says: "a `PoseListener` is anything with a method that takes these three things." Now `Vision` can have a field of that type, and call it:

```java
listener.accept(pose, timestampSeconds, stdDevMeters);
```

And anybody can be the listener. The real robot uses a method reference, because `Drive` has a method with that exact shape:

```java
new Vision(visionIO, ..., drive::addVisionMeasurement);
```

A test uses a lambda, and needs no drive at all:

```java
List<Pose2d> heard = new ArrayList<>();
new Vision(io, ..., (pose, timestampSeconds, stdDevMeters) -> heard.add(pose));
```

- **`@FunctionalInterface`** is a label for the compiler, like `@Override`. The code works without it. With it, if somebody adds a second method one day, Java stops them right there, with an error at the interface instead of ten errors in other files.
- **The names matter.** With a ready-made `Consumer`, the method's parameter is called `t`. Yours are called `timestampSeconds` and `stdDevMeters`. Two `double`s in a row are easy to swap, and the compiler will not notice. Good names are the only guard you have.

> **When to write your own**
>
> If a ready-made one fits, use it. `Supplier`, `Consumer`, `Predicate`, `BooleanSupplier`, and `DoubleSupplier` cover most of robot code, and everybody knows them. Write your own when nothing fits, or when the name would help a reader.

### A list that grows

There is something else in that test: `new ArrayList<>()`. You typed one in Chapter 32 too, in `driveAuto`, to collect the robot's poses. Here is what it is. An array has a fixed length (Chapter 28). You choose it when you make the array, and that is that. But how many good answers will come out of this loop's pictures? Nobody knows until they have been judged.

An `ArrayList` starts empty and grows:

```java
List<Pose2d> accepted = new ArrayList<>();
accepted.add(pose);        // now it holds one
accepted.size();           // 1
accepted.get(0);           // the first one, counting from 0 like an array
```

`List` is the interface, and `ArrayList` is the class that does the work. It is the same split as `VisionIO` and `VisionIOLimelight`: the variable says what you need, and the `new` says which one you picked.

AdvantageKit logs arrays, not lists. When the list is complete, `toArray` copies it into one: `accepted.toArray(new Pose2d[0])`. The empty array in the parentheses only tells Java which type of array you want.

> **Check yourself**
>
> A teammate writes `Pose2d[] accepted = new Pose2d[2];`, because "there are never more than two." What is in the array when only one answer was accepted? What happens when the third one arrives? (Answer below.)

> **Answer**
>
> With one answer, the second box is `null`, and the first code that calls a method on it crashes with a `NullPointerException`. With a third answer, `accepted[2]` throws an `ArrayIndexOutOfBoundsException`. "Never more than two" is the kind of sentence that is true until a match.

---

## 34.6 Build: One Contract, Three Jobs

Now to the code. There are three jobs, and three people can do them at the same time:

| Job | Branch | Brings | The question it answers |
|---|---|---|---|
| A: the eyes | `vision-camera` | `VisionIOLimelight`, `VisionIOSim`, `PretendRobot` | What did the camera say? |
| B: the judge | `vision-judge` | `Vision`, and one method in `Drive` | Do we believe it, and how much? |
| C: the hands | `align-to-tag` | `AlignToTag`, a button, and an auto | What do we do with it? |

> **Working in a pair, or alone?**
>
> Do the jobs in the order A, B, C, on the one branch `vision`, and skip the merges in Section 34.7. Read that section anyway. It has a trap in it that will catch you some day.

### Step 1: The contract, together

Three people cannot start until they agree on what they will hand to each other. So first, at **one** laptop, write the small part that everybody needs:

```bash
git checkout main
git pull
git checkout -b vision
```

Create a package `frc.robot.subsystems.vision`. First, what a camera must be able to do. This is the same IO layer that you have used since Chapter 17:

```java
package frc.robot.subsystems.vision;

import edu.wpi.first.math.geometry.Pose2d;
import edu.wpi.first.math.geometry.Rotation2d;
import org.littletonrobotics.junction.AutoLog;

/** What the program needs from a camera that finds AprilTags. The same shape as every IO layer (Chapter 34). */
public interface VisionIO {
    /**
     * One answer from the camera: "when I took this picture, the robot was here."
     *
     * @param pose where the camera says the robot was, on the field
     * @param timestampSeconds when the picture was taken, not when it arrived
     * @param tagCount how many tags the answer is built on
     * @param averageTagDistanceMeters how far away those tags are, on average
     */
    public record PoseObservation(
        Pose2d pose, double timestampSeconds, int tagCount, double averageTagDistanceMeters) {}

    @AutoLog
    public static class VisionIOInputs {
        public boolean connected = false;
        // Everything that arrived since the last loop: often nothing, sometimes one, now and then two.
        public PoseObservation[] observations = new PoseObservation[0];
        // The tags in the newest picture, by ID.
        public int[] tagIds = new int[0];
    }

    /** Read everything the camera sent since the last loop. */
    public default void updateInputs(VisionIOInputs inputs) {}

    /** Tell the camera which way the robot faces on the field. It needs this to work out the pose (Section 34.3). */
    public default void setRobotHeading(Rotation2d heading) {}
}
```

- **`PoseObservation`** is a record: one answer, with everything needed to judge it. Its time is when the picture was **taken** (Section 31.4).
- **`observations` is an array**, because a loop takes 20 milliseconds, and a camera does not care. Some loops get no answer. If the roboRIO is busy for a moment, the next loop gets two. AdvantageKit can log an array of records.
- **`setRobotHeading`** goes the other way, from us to the camera (Section 34.3). In Chapter 17's words, it is an output.

Then the facts:

```java
package frc.robot.subsystems.vision;

import edu.wpi.first.apriltag.AprilTagFieldLayout;
import edu.wpi.first.apriltag.AprilTagFields;
import edu.wpi.first.math.geometry.Rotation3d;
import edu.wpi.first.math.geometry.Transform3d;
import edu.wpi.first.math.util.Units;

/** Facts about the camera and the tags it looks for (Chapter 34). */
public final class VisionConstants {
    private VisionConstants() {}

    // The camera's name on the network. "limelight" is what a Limelight is called until you rename it.
    public static final String CAMERA_NAME = "limelight";

    // Where every tag is on the 2026 field. Its name is not in capitals, because a layout can be changed (Chapter 24).
    // Pick the same field here and in the Limelight's web page (Section 34.9).
    public static final AprilTagFieldLayout fieldTags = AprilTagFieldLayout.loadField(AprilTagFields.k2026RebuiltWelded);

    // Where the camera sits, from the middle of the robot on the floor: forward, left, up. Then how it is turned.
    // EXAMPLE numbers: 0.20 m forward, 0.25 m up, tilted up 20 degrees. Only the pretend camera uses these.
    // The real Limelight has its own copy, in its web page (Section 34.9).
    public static final Transform3d ROBOT_TO_CAMERA = new Transform3d(
        0.20, 0.0, 0.25, new Rotation3d(0.0, Units.degreesToRadians(-20.0), 0.0));

    // How far off we expect an answer to be, from one tag that is one meter away (Section 34.4). A starting point.
    public static final double STD_DEV_AT_ONE_METER = 0.1;

    // Turning faster than this, the picture and the heading no longer match (from Limelight's own example).
    public static final double MAX_TURN_RADIANS_PER_SECOND = Units.degreesToRadians(360.0);

    // No sign of life for this long means that the camera is gone.
    public static final double SILENCE_SECONDS = 0.5;
}
```

`Transform3d` is the 3D cousin of the `Transform2d` from Chapter 22: how to get from the middle of the robot to the thing that is bolted to it. A negative pitch tilts the camera **up**. Our example numbers fit a small robot with the camera at the front. Put in your own when you have mounted it.

Build, commit, and push. Everybody starts from this commit:

```bash
git add .
git commit -m "Ch34: What a camera must tell us"
git push -u origin vision
```

> **Why agree first?**
>
> Look at what this one small commit does. Person A knows what to produce. Person B knows what to expect, and can test with a fake. Neither has to wait for the other. Professional teams call this **agreeing on the interface**, and it is what makes parallel work possible. An hour at one laptop saves a week of "oh, I thought that **you** would do that."

### Job A: The eyes

```bash
git checkout -b vision-camera
```

A Limelight is a camera with a computer inside. It finds the tags, does the geometry, and publishes the answer on NetworkTables, the same system that carries your dashboard values (Chapter 24). So there is no library to install. You subscribe to a few topics, and publish one.

The names and the order of the numbers come from Limelight's [NetworkTables API page](https://docs.limelightvision.io/docs/docs-limelight/apis/complete-networktables-api):

| Topic | Direction | What it is |
|---|---|---|
| `botpose_orb_wpiblue` | From the camera | MegaTag2's answer, from the blue corner, as a list of numbers |
| `hb` | From the camera | A heartbeat: it goes up by one with every picture |
| `robot_orientation_set` | To the camera | The robot's heading in degrees, and five numbers that may be 0 |

And the list of numbers:

| Place in the list | What it is |
|---|---|
| 0, 1, 2 | x, y, z, in meters |
| 3, 4, 5 | Roll, pitch, yaw, in **degrees** |
| 6 | Latency: how old the picture was when it was sent, in **milliseconds** |
| 7 | How many tags |
| 8 | How far apart the tags are |
| 9 | Average distance to the tags, in meters |
| 10 | Average size of the tags in the picture |
| 11, 18, 25, ... | The ID of the first tag, the second, the third, ... (7 numbers for each tag) |

```java
package frc.robot.subsystems.vision;

import edu.wpi.first.math.geometry.Pose2d;
import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.networktables.DoubleArrayPublisher;
import edu.wpi.first.networktables.DoubleArraySubscriber;
import edu.wpi.first.networktables.DoubleSubscriber;
import edu.wpi.first.networktables.NetworkTable;
import edu.wpi.first.networktables.NetworkTableInstance;
import edu.wpi.first.networktables.TimestampedDoubleArray;
import edu.wpi.first.wpilibj.RobotController;
import java.util.ArrayList;
import java.util.List;

/** A real Limelight, read over NetworkTables (Section 34.6). */
public class VisionIOLimelight implements VisionIO {
    // Where things are in the Limelight's list of numbers (its NetworkTables API page).
    private static final int X = 0;
    private static final int Y = 1;
    private static final int YAW_DEGREES = 5;
    private static final int LATENCY_MILLISECONDS = 6;
    private static final int TAG_COUNT = 7;
    private static final int AVERAGE_DISTANCE = 9;
    // After the first 11 numbers come 7 for every tag, and the first of the 7 is the tag's ID.
    private static final int FIRST_TAG = 11;
    private static final int NUMBERS_PER_TAG = 7;

    private final DoubleArraySubscriber poseSubscriber;
    private final DoubleSubscriber heartbeatSubscriber;
    private final DoubleArrayPublisher headingPublisher;

    public VisionIOLimelight(String name) {
        NetworkTable table = NetworkTableInstance.getDefault().getTable(name);
        // MegaTag2's answer, measured from the blue corner like everything in this book.
        poseSubscriber = table.getDoubleArrayTopic("botpose_orb_wpiblue").subscribe(new double[0]);
        heartbeatSubscriber = table.getDoubleTopic("hb").subscribe(0.0);   // goes up by one with every picture
        headingPublisher = table.getDoubleArrayTopic("robot_orientation_set").publish();
    }

    @Override
    public void updateInputs(VisionIOInputs inputs) {
        double silentSeconds = (RobotController.getFPGATime() - heartbeatSubscriber.getLastChange()) / 1e6;
        inputs.connected = heartbeatSubscriber.get() > 0.0 && silentSeconds < VisionConstants.SILENCE_SECONDS;

        // Not only the newest answer: every answer since the last loop.
        List<PoseObservation> observations = new ArrayList<>();
        for (TimestampedDoubleArray message : poseSubscriber.readQueue()) {
            double[] numbers = message.value;
            if (numbers.length < FIRST_TAG) {
                continue;   // not a full answer
            }
            // It arrived at message.timestamp (in microseconds). The picture is older than that.
            double timestampSeconds = message.timestamp / 1e6 - numbers[LATENCY_MILLISECONDS] / 1e3;
            observations.add(new PoseObservation(
                new Pose2d(numbers[X], numbers[Y], Rotation2d.fromDegrees(numbers[YAW_DEGREES])),
                timestampSeconds,
                (int) numbers[TAG_COUNT],
                numbers[AVERAGE_DISTANCE]));
            inputs.tagIds = readTagIds(numbers);
        }
        inputs.observations = observations.toArray(new PoseObservation[0]);
    }

    @Override
    public void setRobotHeading(Rotation2d heading) {
        // Yaw, then five numbers that MegaTag2 does not need: yaw rate, pitch, pitch rate, roll, roll rate.
        headingPublisher.set(new double[] {heading.getDegrees(), 0.0, 0.0, 0.0, 0.0, 0.0});
        NetworkTableInstance.getDefault().flush();   // send it now: an old heading makes a wrong pose
    }

    /** The IDs of the tags in one answer. */
    private static int[] readTagIds(double[] numbers) {
        int[] ids = new int[(numbers.length - FIRST_TAG) / NUMBERS_PER_TAG];
        for (int i = 0; i < ids.length; i++) {
            ids[i] = (int) numbers[FIRST_TAG + i * NUMBERS_PER_TAG];
        }
        return ids;
    }
}
```

Walk through `updateInputs`:

- **The heartbeat.** If it has not changed for half a second, the camera is gone. Do not use the pose for this. A camera that sees no tag is healthy.
- **`readQueue()`** returns every message since the last call, and not only the newest one.
- **The timestamp.** Three units meet in one line. NetworkTables counts in microseconds, the latency is in milliseconds, and we want seconds.
- **`continue`** jumps straight to the next message in the loop.

`flush()` in the other method sends the heading right away. Normally, NetworkTables waits a moment and sends many values together, which is kinder to the network. Limelight's own library flushes here too.

> **"There is a file called LimelightHelpers"**
>
> Yes, and most FRC teams use it. It is one big Java file from Limelight that you copy into your project, and it wraps every topic in a method. We read the topics ourselves for two reasons. You can see exactly what goes in and out. And it lets a test play the part of the camera (Section 34.10), so you can check this class without owning one.

**The pretend camera.** In Chapter 31, we warned you that the simulator is too kind. Its odometry **is** the truth, because there is no floor to disagree with. For a camera, that is useless. What would it correct?

So first, the simulator needs a truth of its own: where the robot **really** is, separate from where it believes it is. Create `PretendRobot`:

```java
package frc.robot.subsystems.vision;

import edu.wpi.first.math.geometry.Pose2d;
import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.math.geometry.Twist2d;
import edu.wpi.first.math.kinematics.SwerveDriveKinematics;
import edu.wpi.first.math.kinematics.SwerveModulePosition;
import frc.robot.Constants.FieldConstants;
import frc.robot.subsystems.drive.DriveConstants;
import org.littletonrobotics.junction.Logger;

/** Simulator only: where the robot REALLY is, which the robot itself never gets to know (Section 34.6). */
public class PretendRobot {
    // THE ANSWER KEY: worn wheels. For every meter they count, the robot really moves 0.96 m (Section 31.7).
    static final double REAL_METERS_PER_COUNTED_METER = 0.96;

    private final SwerveDriveKinematics kinematics = DriveConstants.createKinematics();
    private Pose2d truePose = new Pose2d(FieldConstants.TAPE_MARK, Rotation2d.kZero);
    private SwerveModulePosition[] lastPositions = new SwerveModulePosition[0];

    /** Pick the pretend robot up, and put it down here. */
    public void placeAt(Pose2d pose) {
        truePose = pose;
    }

    /** Where the pretend robot really is. */
    public Pose2d getTruePose() {
        return truePose;
    }

    /** Move along with the wheels, but not quite as far as they say. */
    void followWheels(SwerveModulePosition[] positions) {
        if (lastPositions.length > 0) {
            Twist2d counted = kinematics.toTwist2d(lastPositions, positions);
            truePose = truePose.exp(new Twist2d(
                counted.dx * REAL_METERS_PER_COUNTED_METER,
                counted.dy * REAL_METERS_PER_COUNTED_METER,
                counted.dtheta));   // the heading stays right, as with a good gyro
        }
        lastPositions = positions;
        Logger.recordOutput("PretendRobot/TruePose", truePose);
    }
}
```

It follows the same wheels as the odometry, but it moves only 0.96 meters for each meter that they count. That is about how worn the example wheels were in Section 31.7. Just like the answer key in Chapter 33, this number is known to you and not to the robot.

Now the camera that looks out from there:

```java
package frc.robot.subsystems.vision;

import edu.wpi.first.apriltag.AprilTag;
import edu.wpi.first.math.geometry.Pose2d;
import edu.wpi.first.math.geometry.Pose3d;
import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.math.geometry.Translation2d;
import edu.wpi.first.math.geometry.Translation3d;
import edu.wpi.first.math.kinematics.SwerveModulePosition;
import edu.wpi.first.wpilibj.Timer;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.function.Supplier;

/** A pretend Limelight: it looks at the 2026 field from the pretend robot, and answers late and a little wrong. */
public class VisionIOSim implements VisionIO {
    // What the pretend lens can see: a Limelight 3G's or 4's field of view, and a distance we picked.
    private static final double HALF_WIDTH_DEGREES = 41.0;
    private static final double HALF_HEIGHT_DEGREES = 28.0;
    private static final double FARTHEST_METERS = 5.0;
    // A tag seen too much from the side cannot be read.
    private static final double STEEPEST_DEGREES = 65.0;

    // A picture every second loop (25 per second). Each one arrives when the next is taken: 0.04 s late.
    private static final int LOOPS_PER_PICTURE = 2;
    // THE ANSWER KEY: how far off x and y are, typically, at one meter. It grows with the distance squared.
    private static final double NOISE_AT_ONE_METER = 0.005;

    private final PretendRobot robot;
    private final Supplier<SwerveModulePosition[]> wheels;
    private final Random random = new Random(34);   // the same "random" numbers on every run, so tests repeat
    private Rotation2d headingFromRobot = Rotation2d.kZero;

    private int loop = 0;
    // The picture that is still being worked on. It arrives with the next one.
    private PoseObservation[] waitingObservations = new PoseObservation[0];
    private int[] waitingTagIds = new int[0];

    /**
     * @param robot where the robot really is
     * @param wheels how far every wheel has rolled, to move the pretend robot along
     */
    public VisionIOSim(PretendRobot robot, Supplier<SwerveModulePosition[]> wheels) {
        this.robot = robot;
        this.wheels = wheels;
    }

    @Override
    public void updateInputs(VisionIOInputs inputs) {
        robot.followWheels(wheels.get());

        inputs.connected = true;
        inputs.observations = new PoseObservation[0];
        if (loop % LOOPS_PER_PICTURE == 0) {
            inputs.observations = waitingObservations;
            inputs.tagIds = waitingTagIds;
            takePicture();
        }
        loop++;
    }

    @Override
    public void setRobotHeading(Rotation2d heading) {
        headingFromRobot = heading;
    }

    /** Look around from where the robot really is, and work out an answer for the next time. */
    private void takePicture() {
        Pose2d truePose = robot.getTruePose();
        Pose3d camera = new Pose3d(truePose).transformBy(VisionConstants.ROBOT_TO_CAMERA);

        List<AprilTag> seen = new ArrayList<>();
        double totalDistance = 0.0;
        Translation2d totalPlace = Translation2d.kZero;
        for (AprilTag tag : VisionConstants.fieldTags.getTags()) {
            if (canSee(camera, tag.pose)) {
                seen.add(tag);
                totalDistance += camera.getTranslation().getDistance(tag.pose.getTranslation());
                // Like MegaTag2, trust the heading we were told. If it is wrong, the place swings around the tag.
                Rotation2d headingError = headingFromRobot.minus(truePose.getRotation());
                totalPlace = totalPlace.plus(truePose.getTranslation().rotateAround(
                    tag.pose.getTranslation().toTranslation2d(), headingError));
            }
        }

        waitingTagIds = new int[seen.size()];
        for (int i = 0; i < waitingTagIds.length; i++) {
            waitingTagIds[i] = seen.get(i).ID;
        }
        if (seen.isEmpty()) {
            waitingObservations = new PoseObservation[0];
            return;
        }

        double averageDistance = totalDistance / seen.size();
        double noise = NOISE_AT_ONE_METER * averageDistance * averageDistance / seen.size();
        Translation2d place = totalPlace.div(seen.size()).plus(
            new Translation2d(noise * random.nextGaussian(), noise * random.nextGaussian()));
        waitingObservations = new PoseObservation[] {
            new PoseObservation(
                new Pose2d(place, headingFromRobot), Timer.getTimestamp(), seen.size(), averageDistance)
        };
    }

    /** Is this tag close enough, inside the picture, and turned toward the camera? It sees through walls, sorry. */
    static boolean canSee(Pose3d camera, Pose3d tag) {
        // The tag, from the camera's point of view: x is ahead, y is left, z is up.
        Translation3d toTag = tag.relativeTo(camera).getTranslation();
        // The camera, from the tag's point of view. A tag's x points out of its printed side.
        Translation3d toCamera = camera.relativeTo(tag).getTranslation();

        return toTag.getNorm() < FARTHEST_METERS
            && toTag.getX() > 0.0
            && Math.abs(degreesOffCenter(toTag.getY(), toTag.getX())) < HALF_WIDTH_DEGREES
            && Math.abs(degreesOffCenter(toTag.getZ(), toTag.getX())) < HALF_HEIGHT_DEGREES
            && Math.abs(degreesOffCenter(toCamera.getY(), toCamera.getX())) < STEEPEST_DEGREES;
    }

    private static double degreesOffCenter(double sideways, double ahead) {
        return Math.toDegrees(Math.atan2(sideways, ahead));
    }
}
```

This is the longest file of the chapter. These are the ideas:

- **`canSee`** asks four things of every tag on the field: is it close enough, is it in front of us, is it inside the picture, and is it turned toward us? The method `relativeTo` answers "where is that, from here?", and it is called both ways around: the tag seen from the camera, and the camera seen from the tag.
- **It is late.** Each picture waits in `waitingObservations` until the next one is taken. Its timestamp says when it was **taken**.
- **It is a bit wrong**, by a random amount that grows with the distance. `nextGaussian()` gives small numbers often and big ones rarely, like real noise. The 34 in `new Random(34)` is a **seed**: it makes the "random" numbers the same on every run. A test that passes only on lucky days is worse than no test.
- **It trusts your heading**, like the real one, and it is fooled in the same way (Section 34.3).

It has limits. It sees tags through walls, and it never misreads one.

**Tie it in.** In `RobotContainer`, add the imports, and make the pretend robot next to the drive:

```java
    // Where the simulated robot really is. On the real robot, nobody asks (Section 34.6).
    private final PretendRobot pretendRobot = new PretendRobot();
```

After the drive is built, choose the camera, the same way as every other IO:

```java
        VisionIO visionIO = switch (mode) {
            case REAL -> new VisionIOLimelight(VisionConstants.CAMERA_NAME);
            case SIM -> new VisionIOSim(pretendRobot, drive::getModulePositions);
            case REPLAY -> new VisionIO() {};
        };
```

The Back button says "the robot is on the tape mark." In the simulator, nobody can carry the robot to the mark, so let the button do that as well:

```java
        // Any mode except autonomous: Back says "the robot is on the tape mark, facing straight away from me" (Section 31.6).
        controller.back().and(RobotModeTriggers.autonomous().negate()).onTrue(
            Commands.runOnce(() -> {
                    Pose2d mark = new Pose2d(
                        FieldConstants.TAPE_MARK, FieldDirections.awayFromDriver(FieldDirections.isRed()));
                    drive.resetPose(mark);
                    pretendRobot.placeAt(mark);   // in the simulator, this button is also your hands
                })
                .ignoringDisable(true)
                .withName("Reset Pose"));
```

And one method for the tests, after `getPose()`:

```java
    /** For tests: the simulated robot, to ask where it really is or to pick it up. */
    PretendRobot getPretendRobot() {
        return pretendRobot;
    }
```

Nobody calls the camera yet, because that is Job B. But you can test it. Add `VisionIOLimelightTest` and `VisionIOSimTest` from Section 34.10. You should have **58** green tests. Commit and push:

```bash
git add .
git commit -m "Ch34: A Limelight, and a pretend one"
git push -u origin vision-camera
```

### Job B: The judge

```bash
git checkout vision
git checkout -b vision-judge
```

```java
package frc.robot.subsystems.vision;

import edu.wpi.first.math.geometry.Pose2d;
import edu.wpi.first.math.geometry.Pose3d;
import edu.wpi.first.wpilibj.Alert;
import edu.wpi.first.wpilibj.Alert.AlertType;
import edu.wpi.first.wpilibj.Timer;
import edu.wpi.first.wpilibj2.command.SubsystemBase;
import frc.robot.subsystems.vision.VisionIO.PoseObservation;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.function.DoubleSupplier;
import java.util.function.Supplier;
import org.littletonrobotics.junction.Logger;
import org.littletonrobotics.junction.networktables.LoggedNetworkBoolean;

/** Reads the camera, throws out answers that cannot be right, and passes on the rest with an honest trust (Chapter 34). */
public class Vision extends SubsystemBase {
    /** Somebody who wants to hear where the camera thinks the robot was. Drive::addVisionMeasurement fits. */
    @FunctionalInterface
    public interface PoseListener {
        /**
         * @param pose where the robot was on the field
         * @param timestampSeconds when it was there
         * @param stdDevMeters how far off this answer tends to be. Bigger means "trust it less"
         */
        void accept(Pose2d pose, double timestampSeconds, double stdDevMeters);
    }

    /** What we decided about one answer, and why. */
    enum Verdict { ACCEPTED, NO_TAG, OFF_THE_FIELD, SPINNING }

    private final VisionIO io;
    private final VisionIOInputsAutoLogged inputs = new VisionIOInputsAutoLogged();
    private final Supplier<Pose2d> robotPose;
    private final DoubleSupplier turnRate;
    private final PoseListener listener;

    private final Alert silentAlert = new Alert(
        "The camera \"" + VisionConstants.CAMERA_NAME + "\" is not answering. The pose comes from the wheels alone.",
        AlertType.kWarning);
    // A switch on the dashboard, to drive the same path with and without the camera (Section 34.8).
    private final LoggedNetworkBoolean useCamera = new LoggedNetworkBoolean("/SmartDashboard/Use Camera", true);

    // The last tags we saw, and when.
    private int[] lastTagIds = new int[0];
    private double lastTagSeconds = Double.NEGATIVE_INFINITY;

    /**
     * @param io the camera
     * @param robotPose where the robot believes it is
     * @param turnRate how fast the robot is turning, in radians per second
     * @param listener who gets the answers that we accept
     */
    public Vision(VisionIO io, Supplier<Pose2d> robotPose, DoubleSupplier turnRate, PoseListener listener) {
        this.io = io;
        this.robotPose = robotPose;
        this.turnRate = turnRate;
        this.listener = listener;
    }

    @Override
    public void periodic() {
        io.setRobotHeading(robotPose.get().getRotation());
        io.updateInputs(inputs);
        Logger.processInputs("Vision", inputs);
        silentAlert.set(!inputs.connected);

        List<Pose2d> accepted = new ArrayList<>();
        List<Pose2d> rejected = new ArrayList<>();
        for (PoseObservation observation : inputs.observations) {
            Verdict verdict = judge(observation, turnRate.getAsDouble());
            Logger.recordOutput("Vision/Verdict", verdict);
            if (verdict != Verdict.ACCEPTED) {
                rejected.add(observation.pose());
                continue;
            }
            accepted.add(observation.pose());
            double stdDevMeters = stdDevMeters(observation);
            Logger.recordOutput("Vision/StdDevMeters", stdDevMeters);
            if (useCamera.get()) {
                listener.accept(observation.pose(), observation.timestampSeconds(), stdDevMeters);
            }
        }
        Logger.recordOutput("Vision/AcceptedPoses", accepted.toArray(new Pose2d[0]));
        Logger.recordOutput("Vision/RejectedPoses", rejected.toArray(new Pose2d[0]));

        if (inputs.connected && inputs.tagIds.length > 0) {
            lastTagIds = inputs.tagIds;
            lastTagSeconds = Timer.getTimestamp();
        }
        Logger.recordOutput("Vision/TagsInView", posesOf(inputs.tagIds).toArray(new Pose3d[0]));
    }

    /**
     * Can this answer be right? A pure function, so the tests can check every rule (Section 34.4).
     *
     * @param observation one answer from the camera
     * @param turnRadiansPerSecond how fast the robot is turning
     */
    static Verdict judge(PoseObservation observation, double turnRadiansPerSecond) {
        if (observation.tagCount() == 0) {
            return Verdict.NO_TAG;   // the camera sends zeros when it sees nothing
        }
        Pose2d pose = observation.pose();
        if (pose.getX() < 0.0 || pose.getX() > VisionConstants.fieldTags.getFieldLength()
                || pose.getY() < 0.0 || pose.getY() > VisionConstants.fieldTags.getFieldWidth()) {
            return Verdict.OFF_THE_FIELD;
        }
        if (Math.abs(turnRadiansPerSecond) > VisionConstants.MAX_TURN_RADIANS_PER_SECOND) {
            return Verdict.SPINNING;
        }
        return Verdict.ACCEPTED;
    }

    /** How far off this answer tends to be: worse with the distance squared, better with more tags (Section 34.4). */
    static double stdDevMeters(PoseObservation observation) {
        double distance = observation.averageTagDistanceMeters();
        return VisionConstants.STD_DEV_AT_ONE_METER * distance * distance / observation.tagCount();
    }

    /**
     * Where the closest tag is that the camera saw in the last half second. Empty if it saw none.
     * The tag's heading points out of its printed side, toward whoever is looking at it.
     */
    public Optional<Pose2d> getTagInView() {
        if (Timer.getTimestamp() - lastTagSeconds > VisionConstants.SILENCE_SECONDS) {
            return Optional.empty();
        }
        Pose2d closest = null;
        for (Pose3d tag : posesOf(lastTagIds)) {
            Pose2d flat = tag.toPose2d();
            if (closest == null || distanceTo(flat) < distanceTo(closest)) {
                closest = flat;
            }
        }
        return Optional.ofNullable(closest);
    }

    private double distanceTo(Pose2d tag) {
        return robotPose.get().getTranslation().getDistance(tag.getTranslation());
    }

    /** Look the tags up on the field's map. An ID that is not on the map is skipped. */
    private static List<Pose3d> posesOf(int[] tagIds) {
        List<Pose3d> poses = new ArrayList<>();
        for (int id : tagIds) {
            VisionConstants.fieldTags.getTagPose(id).ifPresent(poses::add);
        }
        return poses;
    }

    /** For tests: is the "not answering" warning showing? */
    boolean isSilentAlertOn() {
        return silentAlert.get();
    }
}
```

- **`periodic()`** follows the usual order: tell the camera the heading, read its answers, log them. Then it judges every answer and passes on the good ones.
- **`judge` and `stdDevMeters`** are Section 34.4, as pure functions (Chapter 23). They need no robot, so each rule gets a test.
- **`Verdict`** says **why** an answer was refused, and it goes into the log. In March, "the camera is not working" and "every answer was `OFF_THE_FIELD`" are very different sentences.
- **`useCamera`** is a switch for the dashboard. When it is off, the camera is still read, judged, and logged. Only the last step is skipped. You need that for a fair comparison.
- **`getTagInView()`** is for Job C. It returns an `Optional`, because often there is no tag. It remembers a tag for half a second, so that one missed picture does not matter.

Like `Sensors` in Chapter 25, `Vision` is a subsystem that no command ever requires. It is one because its `periodic()` has to run in each loop.

Then open the door in `Drive`, right after `resetPose`:

```java
    /**
     * Listen to a camera: pull the pose toward what it saw, by as much as it deserves (Sections 31.4 and 34.4).
     *
     * @param pose where the camera says the robot was
     * @param timestampSeconds when the picture was taken. The estimator compares it with where the wheels were then
     * @param stdDevMeters how far off this answer tends to be
     */
    public void addVisionMeasurement(Pose2d pose, double timestampSeconds, double stdDevMeters) {
        // Infinitely unsure about the heading: the camera got it from us, so it has nothing new to say (Section 34.3).
        poseEstimator.addVisionMeasurement(
            pose, timestampSeconds, VecBuilder.fill(stdDevMeters, stdDevMeters, Double.POSITIVE_INFINITY));
    }
```

That is the whole fusion: one call. In Chapter 31, you chose a pose estimator over plain odometry so that this day would be easy.

In `RobotContainer`, add a field `private final Vision vision;` under the drive's, and build it after the drive:

```java
        // After the drive, so that its periodic() runs after the drive's and sees this loop's pose (Chapter 20).
        vision = new Vision(
            new VisionIO() {},   // no camera yet: another branch brings it
            drive::getPose,
            () -> drive.getChassisSpeeds().omegaRadiansPerSecond,
            drive::addVisionMeasurement);
```

Person A has the cameras, so use the empty one from Chapter 25 for now. It reports `connected = false`, so the alert will be on. That is correct: there is no camera.

Add `FakeVisionIO`, `VisionTest`, and the new test in `DriveTest` from Section 34.10. You should have **59** green tests. Commit and push:

```bash
git add .
git commit -m "Ch34: Judge every camera answer, and fuse the good ones"
git push -u origin vision-judge
```

### Job C: The hands

```bash
git checkout vision
git checkout -b align-to-tag
```

The driver holds a button, and the robot drives to a spot in front of the tag, faces it, and stops. You have done this before: `ParkAtWall` in Chapter 26 was the same idea in one direction. Now there are three: x, y, and the heading.

**The goal.** It is 1.2 meters out from the tag's printed side, turned around to look at it. For tag 4, you worked it out in Section 34.2: (10.11, 4.04), facing 0.

Why 1.2 and not 0.5? Tag 4 hangs at 1.12 meters, and the camera sits at 0.25. When the robot gets close, the tag climbs out of the top of the picture. At 1.2 meters, it is still inside.

**The speed.** P control, on the whole arrow at once. The farther away, the faster, up to a top speed:

```
speed = 2.0 × distance to go, but at most 0.8 meters per second
```

The robot is 1.0 meter away: 2.0 × 1.0 = 2.0, which is capped at 0.8. At 0.40 meters, the cap ends. At 0.10 meters, it creeps at 0.2 meters per second.

> **Why not cap x and y separately?**
>
> Say the robot has to go 2 meters ahead and 1 meter left. P asks for 4.0 and 2.0. Cap each one at 0.8, and both become 0.8: the robot goes off at 45 degrees, which is not where the goal is. Cap the **length** of the arrow instead, and the direction survives. It is the round deadband of Section 30.6 again.

```java
package frc.robot.commands;

import edu.wpi.first.math.MathUtil;
import edu.wpi.first.math.geometry.Pose2d;
import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.math.geometry.Transform2d;
import edu.wpi.first.math.geometry.Translation2d;
import edu.wpi.first.math.kinematics.ChassisSpeeds;
import edu.wpi.first.math.util.Units;
import edu.wpi.first.wpilibj.Alert;
import edu.wpi.first.wpilibj.Alert.AlertType;
import edu.wpi.first.wpilibj2.command.Command;
import frc.robot.subsystems.drive.Drive;
import java.util.Optional;
import java.util.function.Supplier;
import org.littletonrobotics.junction.Logger;

/** Drives to a spot straight in front of an AprilTag, facing it, and stops there (Section 34.6). */
public class AlignToTag extends Command {
    // From the tag to the middle of the robot. Much closer, and the tag leaves the top of the picture.
    public static final double STOP_DISTANCE_METERS = 1.2;

    // Starting points, tried only in the simulator.
    public static final double DRIVE_KP = 2.0;   // meters per second, for every meter still to go
    public static final double TURN_KP = 3.0;   // radians per second, for every radian still to turn
    public static final double TOP_SPEED_METERS_PER_SECOND = 0.8;
    public static final double TOP_TURN_RADIANS_PER_SECOND = 2.0;

    // Close enough.
    public static final double TOLERANCE_METERS = 0.02;
    public static final double TOLERANCE_RADIANS = Units.degreesToRadians(2.0);

    private final Drive drive;
    private final Supplier<Optional<Pose2d>> tagInView;
    private final Alert noTagAlert = new Alert("Align To Tag: no tag in view, so the robot stayed put.", AlertType.kWarning);

    private Optional<Pose2d> goal = Optional.empty();

    /**
     * @param drive the drive to move
     * @param tagInView the tag to line up with, or empty if the camera sees none. Asked once, at the start
     */
    public AlignToTag(Drive drive, Supplier<Optional<Pose2d>> tagInView) {
        this.drive = drive;
        this.tagInView = tagInView;
        addRequirements(drive);
    }

    @Override
    public void initialize() {
        goal = tagInView.get().map(AlignToTag::goalInFrontOf);
        noTagAlert.set(goal.isEmpty());
        goal.ifPresent(pose -> Logger.recordOutput("AlignToTag/Goal", pose));
    }

    @Override
    public void execute() {
        goal.ifPresent(pose -> drive.runFieldRelative(speedsToward(pose, drive.getPose())));
    }

    @Override
    public boolean isFinished() {
        return goal.map(pose -> isThere(pose, drive.getPose())).orElse(true);   // no goal: nothing to do
    }

    @Override
    public void end(boolean interrupted) {
        drive.stop();
    }

    /** The spot in front of a tag: out from its printed side, and turned around to look at it. */
    static Pose2d goalInFrontOf(Pose2d tag) {
        return tag.transformBy(new Transform2d(STOP_DISTANCE_METERS, 0.0, Rotation2d.k180deg));
    }

    /**
     * P control on a whole pose: straight toward the goal, and the short way around to its heading.
     *
     * @param goal where the robot should end up
     * @param robot where the robot is now
     * @return field speeds: the farther away, the faster, up to the top speeds
     */
    static ChassisSpeeds speedsToward(Pose2d goal, Pose2d robot) {
        Translation2d toGo = goal.getTranslation().minus(robot.getTranslation());
        double speed = Math.min(DRIVE_KP * toGo.getNorm(), TOP_SPEED_METERS_PER_SECOND);
        double direction = Math.atan2(toGo.getY(), toGo.getX());

        double toTurn = goal.getRotation().minus(robot.getRotation()).getRadians();
        double turnRate = MathUtil.clamp(
            TURN_KP * toTurn, -TOP_TURN_RADIANS_PER_SECOND, TOP_TURN_RADIANS_PER_SECOND);

        return new ChassisSpeeds(speed * Math.cos(direction), speed * Math.sin(direction), turnRate);
    }

    /** Close enough, in place and in heading? */
    static boolean isThere(Pose2d goal, Pose2d robot) {
        return goal.getTranslation().getDistance(robot.getTranslation()) < TOLERANCE_METERS
            && Math.abs(goal.getRotation().minus(robot.getRotation()).getRadians()) < TOLERANCE_RADIANS;
    }
}
```

- **It asks for the tag once**, in `initialize()`, and turns it into a goal on the field. From then on, it drives by the **pose**, not by the picture. If somebody walks between the robot and the tag, the wheels carry on, and the camera helps again when it can. This is the payoff of pose fusion. Code that chases the tag inside the picture stops as soon as the tag is hidden.
- **`goal.map(...)`, `ifPresent(...)`, `orElse(true)`** are Chapter 30's tools for a box that may be empty. No tag means no goal, and with no goal the command ends at once, without moving. An align button must never guess.
- **`runFieldRelative`**, because the arrow from robot to goal is measured on the field.

In `RobotContainer`, a constant at the top of the class:

```java
    // In autonomous, stop trying after this long (Chapter 12: a timeout on every step).
    private static final double ALIGN_TIMEOUT_SECONDS = 4.0;
```

Two methods after `pathAuto`:

```java
    /** Drive a path to get close, then let the tag bring the robot in (Section 34.6). Package-private, for the tests. */
    Command straightOutThenAlign() {
        return new PathPlannerAuto("Straight Out")
            .andThen(alignToTag().withTimeout(ALIGN_TIMEOUT_SECONDS))
            .andThen(drive.holdStill())
            .withName("Straight Out, Then Align");
    }

    /** Line up with the closest tag that the camera sees. A new command every time. */
    private Command alignToTag() {
        return new AlignToTag(drive, Optional::empty).withName("Align To Tag");
    }
```

Person B has the real `getTagInView()`, and you do not. So hand in `Optional::empty` for now: "there is never a tag." **Remember that you did this.**

Then one line in `configureAutoChooser`, after `Out And Back`:

```java
            autoChooser.addOption("Straight Out, Then Align", straightOutThenAlign());
```

And the button, right after Back's binding, with a row in the controls table in the Javadoc:

```java
        // Teleop: hold X to line up with a tag. Let go, and the sticks have the robot back at once (Section 34.6).
        controller.x().and(RobotModeTriggers.teleop()).whileTrue(alignToTag());
```

```java
     * Teleop         X              Align to the closest AprilTag in view (hold; let go to stop)
```

X is also a Test mode button (Section 29.9). The two never meet, because each one checks its mode.

Add `AlignToTagTest` from Section 34.10. You should have **56** green tests. Commit and push:

```bash
git add .
git commit -m "Ch34: Line up with a tag"
git push -u origin align-to-tag
```

---

## 34.7 Build: Three Branches Become One

Sit down at one laptop, all three of you. One person types, and the other two look. Get everybody's work first:

```bash
git checkout vision
git pull
git fetch
```

### The first merge: no trouble

```bash
git merge origin/vision-camera
```

```
Updating 553b120..66757b3
Fast-forward
```

Nobody else has changed `vision`, so Git only moves the branch forward (Section 11.7).

### The second merge: trouble, as planned

```bash
git merge origin/vision-judge
```

```
Auto-merging src/main/java/frc/robot/RobotContainer.java
CONFLICT (content): Merge conflict in src/main/java/frc/robot/RobotContainer.java
Automatic merge failed; fix conflicts and then commit the result.
```

There are three conflicts, all in `RobotContainer`. That is no accident. It is the file where everything meets, so it is the file where people meet. (The names after `>>>>>>>` say `origin/vision-judge` on your screen.)

**One: the imports.**

```
<<<<<<< HEAD
import frc.robot.subsystems.vision.PretendRobot;
import frc.robot.subsystems.vision.VisionConstants;
import frc.robot.subsystems.vision.VisionIO;
import frc.robot.subsystems.vision.VisionIOLimelight;
import frc.robot.subsystems.vision.VisionIOSim;
=======
import frc.robot.subsystems.vision.Vision;
import frc.robot.subsystems.vision.VisionIO;
>>>>>>> vision-judge
```

Keep both. `VisionIO` is there twice, so delete one of the two.

**Two: the fields.**

```
<<<<<<< HEAD
    // Where the simulated robot really is. On the real robot, nobody asks (Section 34.6).
    private final PretendRobot pretendRobot = new PretendRobot();
=======
    private final Vision vision;
>>>>>>> vision-judge
```

Keep both. **Accept Both Changes** in VS Code does it.

**Three: the constructor.** This is the interesting one:

```
<<<<<<< HEAD
        VisionIO visionIO = switch (mode) {
            case REAL -> new VisionIOLimelight(VisionConstants.CAMERA_NAME);
            case SIM -> new VisionIOSim(pretendRobot, drive::getModulePositions);
            case REPLAY -> new VisionIO() {};
        };
=======
        // After the drive, so that its periodic() runs after the drive's and sees this loop's pose (Chapter 20).
        vision = new Vision(
            new VisionIO() {},   // no camera yet: another branch brings it
            drive::getPose,
            () -> drive.getChassisSpeeds().omegaRadiansPerSecond,
            drive::addVisionMeasurement);
>>>>>>> vision-judge
```

Accept both, and it builds. All the tests pass, too. We tried it. And it is **wrong**. Person A makes a camera that nobody uses, and Person B uses a camera that does not exist. The right answer is on neither side. Put A's part first, then B's, and change one line of B's:

```java
        vision = new Vision(
            visionIO,
```

Person B knew that this line would have to change, and left a comment there. Be like Person B.

Build. Then finish the merge:

```bash
git add .
git commit -m "Ch34: Merge the judge, and give it a camera"
```

### The third merge: too quiet

```bash
git merge origin/align-to-tag
```

```
Auto-merging src/main/java/frc/robot/RobotContainer.java
Merge made by the 'ort' strategy.
```

No conflict. (If your lines sit in a slightly different order, you may get one. Then keep both sides.) Build: **67** tests, all green. That is 53 old ones, 5 from A, 6 from B, and 3 from C.

Three people, three branches, everything green. Are you done?

Start the simulator, enable Teleop on the mark, and hold X. Nothing happens. The alert says "no tag in view," and tag 4 is straight in front of the robot.

> **Check yourself**
>
> Find it before you read on. Nobody made a mistake. Each branch is right by itself. Where is the missing piece? (Answer below.)

> **Answer**
>
> `new AlignToTag(drive, Optional::empty)`. Person C had no camera, so C's code says "there is never a tag." Git saw nothing to argue about, because nobody else touched that line. The compiler saw nothing either: `Optional::empty` is a perfectly good supplier.

Change it to the real one, and delete the import of `Optional`, which nobody needs anymore:

```java
    /** Line up with the closest tag that the camera sees. A new command every time. */
    private Command alignToTag() {
        return new AlignToTag(drive, vision::getTagInView).withName("Align To Tag");
    }
```

This is Section 11.9 again: a clean merge that is still broken. A conflict is Git's way of saying "somebody has to think here." When Git says nothing, somebody still has to think.

### The two tests that no branch could write

How do you make sure that it stays fixed? Every one of the 67 tests checks one person's part. None of them checks that the parts are **connected**, and each branch had only a third of the robot, so none of them could have.

Add the two tests from "Two for the whole robot" in Section 34.10. If you add them **before** you fix `Optional::empty`, `straightOutThenAlignStopsInFrontOfTheTag` is red, and it is the only one of 69 that is. Now you have **69** green tests. Commit and push:

```bash
git add .
git commit -m "Ch34: Connect the align button to the camera, and test the whole robot"
git push
```

> **Placeholders need a flag**
>
> A placeholder like `Optional::empty` is a fine way to keep three people moving. A **silent** placeholder is a trap. Person B's had a comment, and Person C's had none. Pick a word for your team, like `TODO`, and put it on each one. VS Code can search the whole project for it (Ctrl+Shift+F). Do that after each merge, before you call it done.

---

## 34.8 Watch It in the Simulator

Run **WPILib: Simulate Robot Code**, connect AdvantageScope, and open your **2D Field** tab with the 2026 field. Set the alliance to blue. You want two robots on this map:

1. `RealOutputs` > `Drive` > `Pose`, as the robot: where it **believes** it is.
2. `RealOutputs` > `PretendRobot` > `TruePose`, as a **Ghost**: where it **really** is.

Add `RealOutputs` > `Vision` > `TagsInView` as well, to see which tags the camera is looking at.

### Step 1: The robot finds itself

Restart the simulation, and do not touch anything. Do not press Back. Watch the first two seconds.

In Chapter 31, the robot sat in the blue corner until you told it where it was. Now it sits there for a blink, and then slides across half the field, onto the ghost. In our simulator, the pose was within 10 centimeters of the truth about one second after the first picture. The robot was disabled the whole time. Nobody told it anything.

It works because the heading happened to be right: the pretend robot faces 0, and the code starts at 0. That is lucky, and on the real robot you make that luck with Start.

### Step 2: Worn wheels

In Elastic, find **Use Camera** and turn it off. Press **Back**, enable Teleop, and drive around, with a few long straight lines. The robot and its ghost slowly come apart. This is what Chapter 31 measured with tape, and now you can see it.

Turn the camera on again, and point the robot at the middle of the red side. The robot slides onto its ghost.

Now face a side wall, where there are no tags, and drive some more. The two drift apart again. Turn around, and they meet. That is the rhythm of a real match: drift a little, look, and be right again.

### Step 3: The wrong heading

Drive to about 3 meters from the tag, turn the robot about 10 degrees to one side, and stop. Press **Start**, which now tells a lie: "I am facing straight away from you."

The ghost does not move. The robot slides more than half a meter to the side, and settles there, **sure of itself**. Section 34.3's ball on a string. Press **Back** to bring everything home.

### Step 4: Hold X

On the mark, enable Teleop and hold **X**. The robot drives up to the tag and stops 1.2 meters in front of it. Let go, drive off to one side until the robot sees the tag at an angle, and hold X again. It slides and turns at the same time.

Then face away from every tag, and hold X. It must not move, and the alert must be on.

### Step 5: The two autos

Choose `Straight Out, Then Align`, and run it in Autonomous. The path brings the robot close, and the tag brings it in. A path is good at going far, and a tag is good at being exact. Many of the best autonomous routines in FRC are built like this.

Last, repeat our table from Section 34.1. Run `Straight Out` with the camera off, and then with the camera on, and press Back before every run. Compare `TruePose` with the end of the path at (10.0, 4.0).

> **What this simulator cannot tell you**
>
> The pretend camera is bolted on exactly where the code says. It is never bumped, never blurry, and never blinded by a window. The numbers in this section prove that your **code** is right. They say nothing about your camera.

---

## 34.9 The Real Camera

This section has not been tried on a real Mini Swerve yet. The steps come from Limelight's documentation and from the simulator. Where your robot disagrees with the book, believe the robot, and write it on the fact sheet.

> **Rules for vision on a real robot**
>
> 1. **Nobody stands between the robot and the tag.** That is where it is going.
> 2. **Nothing hard near the tag.** The robot stops 1.2 meters from it, if everything works. All of Section 30.9's rules hold too: safety glasses, a clear and taped area, a safety person, and everybody else behind the driver.
> 3. **Pose first, wheels second.** Do not hold X, and do not run an auto, until the pose agrees with the tape measure (Step 5).
> 4. A thumb on the button, and a hand on **Enter**. Letting go of X stops it. Enter disables.
> 5. **One tag in the room.** Cover or turn over every other tag. A tag on the workbench tells the camera that the workbench is the field.

### Step 1: Mount it

Read the Quick-Start page for **your** Limelight model first. The label on the case says which one it is, and the wiring is not the same for all of them. For power, that page tells you the wires, the breaker, and the slot on the PDH. Ethernet goes to the radio, like the roboRIO's.

Put the camera at the front, low, and tilted up by about 20 degrees. Make the mount **stiff**. A camera that shakes sees a field that shakes. And with a tag 3 meters away, a mount that turns by 1 degree moves the robot by 6 centimeters.

Then measure, with the robot on the floor: how far is the lens from the **middle of the robot**, forward and to the side, and how high above the floor? How far is it tilted? Write all of it on the fact sheet.

### Step 2: Set it up

Connect your laptop to the robot's network and open `http://limelight.local:5801`. (If that does not answer, the Quick-Start page has other ways in.) Then, in the camera's own web page:

1. **Settings.** Enter your team number. Limelight recommends a fixed address: `10.TE.AM.11`. Leave the camera's name alone, or change `CAMERA_NAME` too. Restart the robot's power afterward.
2. **The pipeline.** Set its type to AprilTags (it is also called Fiducial Markers), the family to **36h11**, and the size to **165.1** millimeters. Turn on **Full 3D**.
3. **Where the camera sits.** Enter your measurements from Step 1: forward, right, up, roll, pitch, yaw. Careful: Limelight asks for the distance to the **right**, and WPILib counts to the left. Then look at the 3D view. The camera in the picture should sit where yours sits, and look **up**.
4. **The map.** Download the 2026 **Welded** map from Limelight's [downloads page](https://docs.limelightvision.io/docs/resources/downloads), and upload it in the pipeline's advanced settings.
5. **Exposure.** As low as you can go while the tag is still found every time. A short exposure means less blur when the robot moves. The picture will look much too dark to you. The camera does not mind.

The names of the tabs move around between versions. If you cannot find something, look at Limelight's own pages, listed at the end of this chapter.

> **Two maps, one field**
>
> The Limelight uses its map to work out the pose. Your code uses its own map, `fieldTags`, to know where to drive. They have to be the same field. FRC fields are built in two versions, "welded" and "AndyMark," and their tags differ by a centimeter or two. This book uses Welded in both places. Before an event, find out which version it has, and change **both**.

> **A Limelight 4 has a gyro of its own**
>
> It has settings for blending that gyro with yours, called IMU modes. Mode 0 means "use only the heading that the robot sends," and that is what our code was written for. Try the others after everything works. They are in Explore.

### Step 3: Hang the tag

Print tag **4** from FIRST's official file (the link is at the end of the chapter). Print it at **100 percent**, and measure the black square: it must be 165.1 millimeters wide. If the printer shrank it by 5 percent, every distance will be wrong by 5 percent. Glue it to something flat and stiff, because a curled tag gives a curled answer. Leave a white border around it.

Now put it where the map says it is. Stand on the mark, looking away from the driver:

| Direction | Distance |
|---|---|
| Straight ahead from the mark | **3.31 m** |
| To the left of the center line | **3.5 cm** |
| Height of the center of the tag | **1.12 m** |
| Facing | Straight back at the mark |

The mark is where the **middle** of the robot goes. The corner of your L is at the robot's front left corner (Section 31.7), so do not measure from the L. Take your time with this. The robot will believe this tag completely, so a tag that hangs 5 centimeters too far left moves your whole field 5 centimeters to the left.

There is no tag 3 in your shop, and it is not missed. With one tag, the camera is trusted a little less.

### Step 4: Does it answer?

Deploy. Set the Driver Station to **Blue 1**, as in Section 31.7. A red robot's mark faces the other way, and there is no tag there. Leave the robot **disabled**, and put it on the mark. Look at Elastic and AdvantageScope:

- The alert "The camera is not answering" is **off**. Pull the camera's Ethernet cable: the alert comes on. Plug it in again.
- `Vision` > `TagIds` shows 4, and nothing else.
- `RealOutputs` > `Vision` > `Verdict` says `ACCEPTED`.

Line up. Press **Start**, and **not** Back. The pose should slide to about (8.0, 4.0) by itself.

### Step 5: Is it telling the truth?

Still disabled. Turn off **Use Camera**, and look at `AcceptedPoses`: it shows what the camera says, without any help from the wheels. Put the robot, by hand, at these places, facing 0. Measure each place with a tape, from the mark:

| Place | Tape x | Tape y | Camera x | Camera y | How much it shakes |
|---|---|---|---|---|---|
| On the mark | 8.00 | 4.00 | | | |
| 1 m ahead | 9.00 | 4.00 | | | |
| 1 m ahead, 0.5 m left | 9.00 | 4.50 | | | |
| 2 m ahead | 10.00 | 4.00 | | | |

What do you see?

- **Off by the same amount everywhere?** The tag hangs in the wrong place, or the camera's forward or right number is wrong.
- **Fine up close, and wrong by more and more farther away?** The size of the tag, or the camera's tilt.
- **Off to the side, and more when you are farther away?** The heading. Line up, press Start, and try again.

The last column is your real noise. The formula in Section 34.4 guesses that it gets four times bigger when the distance doubles. Does it?

Fix what you can, and put the table on the fact sheet. Then copy your camera's measurements into `ROBOT_TO_CAMERA` as well, so that the simulator looks through **your** camera. Turn Use Camera back on.

### Step 6: Hold X

Safety person ready. Robot on the mark, "Enabling!", Teleop. Tap X for half a second, and let go. Did it start **toward** the tag? Then hold it.

It should stop with its middle 1.2 meters from the wall that the tag hangs on. Measure it. Do it from five different places, with a different heading every time:

| Start | Distance from the tag (cm, should be 120) | Off to the side (cm) | Off in heading (degrees) |
|---|---|---|---|
| On the mark | | | |
| Half a meter left of the mark | | | |
| Half a meter right of the mark | | | |
| Turned 20 degrees | | | |
| Half a meter ahead of the mark | | | |

If it weaves, lower `DRIVE_KP` from 2.0 to 1.5. If it stops short and never finishes, your robot needs a bit more speed at the end: is the kS from Chapter 33 right?

### Step 7: The experiment

You have been waiting for this since Chapter 32. Run `Straight Out` three times with **Use Camera** off, and three times with it on. Start on the mark each time, with Start and Back. Then run `Out And Back` with the robot **20 centimeters to the right** of the mark, twice each way. Look for free space first.

Predict before you run. Then measure from where the robot stopped to where it should have stopped, with a tape:

| Run | Camera off (cm) | Camera on (cm) |
|---|---|---|
| `Straight Out`, 1 | | |
| `Straight Out`, 2 | | |
| `Straight Out`, 3 | | |
| `Out And Back`, 20 cm off, 1 | | |
| `Out And Back`, 20 cm off, 2 | | |

By how many percent did the camera shrink the average mistake?

If the last two rows are small with the camera on, stop for a moment. In Section 32.9, you wrote down that the robot believes everything you tell it. It does not anymore.

### Step 8: Straight out, then align

Run the new auto. If the path ends with the tag out of sight, the align step ends at once, and the robot holds still. That is a good way to fail.

### When something looks wrong

| What you see | What it usually means |
|---|---|
| "The camera is not answering," but its web page works | The team number in the Limelight's settings, or its name is not `limelight` |
| No tags, although the tag is in the picture | Pipeline type, tag family, or the exposure is too low |
| `Verdict` is `NO_TAG` all the time | The camera is alive and sees nothing. Point it at the tag |
| `Verdict` is `OFF_THE_FIELD` | The wrong map, or a tag that does not belong here |
| The pose is off to the side by a lot | The heading. Press Start |
| The pose jumps between two places | Two tags with the same number, or a second tag in the room |
| The pose shakes while the robot stands still | A loose mount, or `STD_DEV_AT_ONE_METER` is too small |
| The robot starts an auto by jumping sideways | The auto reset the pose to its start, and the camera disagrees. Who is right? Measure |
| X does nothing | No tag in the last half second. The alert says so |

Commit your measurements:

```bash
git add .
git commit -m "Ch34: Camera position and vision table from our robot"
git push
```

---

## 34.10 Tests: Sixteen More

First, one old test needs a new line. `onRedTheSameAutoIsTurnedAround` starts on red's side of the field, and there is a camera now that knows where the pretend robot **really** is: on the blue mark, facing the other way. Without help, the test still passes, but only by luck. The robot gets thrown around the field in the first second, and finds its way back before anybody checks. Put the pretend robot where red's robot would be:

```java
        // The camera sees where the pretend robot really is, so put it at red's start (Section 34.10).
        robotContainer.getPretendRobot().placeAt(new Pose2d(8.54, 4.07, Rotation2d.k180deg));
```

You will see where it goes at the end of this section, when we change that file.

### Job A: five tests

`VisionIOLimelightTest` plays the part of the camera. It publishes a list of numbers on NetworkTables, and checks what our class makes of it. This is why we did not hide the topics behind a library: you can test the **real** hardware class, on a laptop, without the hardware. Create it in `src/test/java/frc/robot/subsystems/vision`:

```java
package frc.robot.subsystems.vision;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.first.hal.HAL;
import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.networktables.DoubleArrayPublisher;
import edu.wpi.first.networktables.DoubleArraySubscriber;
import edu.wpi.first.networktables.DoublePublisher;
import edu.wpi.first.networktables.NetworkTable;
import edu.wpi.first.networktables.NetworkTableInstance;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Plays the part of a Limelight on NetworkTables, and checks what our code makes of it (Section 34.10). */
class VisionIOLimelightTest {
    private static final String NAME = "limelight-test";

    private final VisionIOInputsAutoLogged inputs = new VisionIOInputsAutoLogged();
    private VisionIOLimelight io;
    private DoubleArrayPublisher posePublisher;
    private DoublePublisher heartbeatPublisher;
    private DoubleArraySubscriber headingSubscriber;

    @BeforeEach
    void setUp() {
        HAL.initialize(500, 0);
        io = new VisionIOLimelight(NAME);
        NetworkTable table = NetworkTableInstance.getDefault().getTable(NAME);
        posePublisher = table.getDoubleArrayTopic("botpose_orb_wpiblue").publish();
        heartbeatPublisher = table.getDoubleTopic("hb").publish();
        headingSubscriber = table.getDoubleArrayTopic("robot_orientation_set").subscribe(new double[0]);
    }

    @AfterEach
    void tearDown() {
        posePublisher.close();
        heartbeatPublisher.close();
        headingSubscriber.close();
    }

    @Test
    void aLimelightsListOfNumbersBecomesAnObservation() {
        long arrived = 5_000_000;   // microseconds
        posePublisher.set(new double[] {
            8.02, 3.98, 0.0,          // x, y, z
            0.0, 0.0, 12.0,           // roll, pitch, yaw
            40.0,                     // latency, in milliseconds
            2.0, 0.4, 3.2, 0.5,       // tag count, span, average distance, average area
            3.0, 0, 0, 0, 0, 0, 0,    // tag 3 and its six other numbers
            4.0, 0, 0, 0, 0, 0, 0     // tag 4 and its six other numbers
        }, arrived);

        io.updateInputs(inputs);

        assertEquals(1, inputs.observations.length);
        assertEquals(8.02, inputs.observations[0].pose().getX(), 1e-9);
        assertEquals(12.0, inputs.observations[0].pose().getRotation().getDegrees(), 1e-9);
        assertEquals(4.96, inputs.observations[0].timestampSeconds(), 1e-9);   // 0.04 s before it arrived
        assertEquals(2, inputs.observations[0].tagCount());
        assertEquals(3.2, inputs.observations[0].averageTagDistanceMeters(), 1e-9);
        assertArrayEquals(new int[] {3, 4}, inputs.tagIds);

        io.updateInputs(inputs);   // nothing new since the last loop
        assertEquals(0, inputs.observations.length);
    }

    @Test
    void theCameraIsConnectedOnlyWhileItsHeartBeats() {
        io.updateInputs(inputs);
        assertFalse(inputs.connected);

        heartbeatPublisher.set(1.0);
        io.updateInputs(inputs);
        assertTrue(inputs.connected);
    }

    @Test
    void theCameraHearsOurHeadingInDegrees() {
        io.setRobotHeading(Rotation2d.kCCW_90deg);

        double[] sent = headingSubscriber.get();
        assertEquals(6, sent.length);
        assertEquals(90.0, sent[0], 1e-9);
    }
}
```

And two for the pretend camera. The second one is Section 34.3's ball on a string:

```java
package frc.robot.subsystems.vision;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;

import edu.wpi.first.hal.HAL;
import edu.wpi.first.math.geometry.Pose2d;
import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.math.geometry.Translation2d;
import edu.wpi.first.math.kinematics.SwerveModulePosition;
import frc.robot.Constants.FieldConstants;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The pretend camera: does it see what a real one would, and is it fooled by the same things? (Section 34.6) */
class VisionIOSimTest {
    private final PretendRobot robot = new PretendRobot();
    private final VisionIOInputsAutoLogged inputs = new VisionIOInputsAutoLogged();
    private VisionIOSim camera;

    @BeforeEach
    void setUp() {
        HAL.initialize(500, 0);
        SwerveModulePosition[] parked = {
            new SwerveModulePosition(), new SwerveModulePosition(), new SwerveModulePosition(), new SwerveModulePosition()
        };
        camera = new VisionIOSim(robot, () -> parked);
    }

    /** Three loops: the first takes a picture, and the third delivers it. */
    private void waitForAPicture() {
        for (int loop = 0; loop < 3; loop++) {
            camera.updateInputs(inputs);
        }
    }

    @Test
    void fromTheMarkItSeesTags3And4() {
        waitForAPicture();
        assertArrayEquals(new int[] {3, 4}, inputs.tagIds);

        robot.placeAt(new Pose2d(FieldConstants.TAPE_MARK, Rotation2d.kCCW_90deg));   // now it looks at a side wall
        waitForAPicture();
        waitForAPicture();
        assertArrayEquals(new int[0], inputs.tagIds);
        assertEquals(0, inputs.observations.length);
    }

    @Test
    void aHeadingThatIsTenDegreesOffPutsTheRobotHalfAMeterAway() {
        camera.setRobotHeading(Rotation2d.fromDegrees(10.0));   // really, it faces 0
        waitForAPicture();

        Translation2d place = inputs.observations[0].pose().getTranslation();
        assertEquals(0.58, place.getDistance(FieldConstants.TAPE_MARK), 0.1);   // Section 34.3's hand math
    }
}
```

### Job B: six tests

A fake camera:

```java
package frc.robot.subsystems.vision;

import edu.wpi.first.math.geometry.Rotation2d;

/** A pretend camera for tests: it says whatever the test puts here (Chapter 34). */
class FakeVisionIO implements VisionIO {
    boolean connected = true;
    PoseObservation[] observations = new PoseObservation[0];
    int[] tagIds = new int[0];
    // The last heading that the program told the camera.
    Rotation2d heading = Rotation2d.kZero;

    @Override
    public void updateInputs(VisionIOInputs inputs) {
        inputs.connected = connected;
        inputs.observations = observations;
        inputs.tagIds = tagIds;
    }

    @Override
    public void setRobotHeading(Rotation2d heading) {
        this.heading = heading;
    }
}
```

The five tests of the judge:

```java
package frc.robot.subsystems.vision;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.first.hal.HAL;
import edu.wpi.first.math.geometry.Pose2d;
import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.wpilibj.simulation.SimHooks;
import edu.wpi.first.wpilibj2.command.CommandScheduler;
import frc.robot.subsystems.vision.Vision.Verdict;
import frc.robot.subsystems.vision.VisionIO.PoseObservation;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Which camera answers we believe, and how much (Section 34.4). */
class VisionTest {
    private static final Pose2d ON_THE_MARK = new Pose2d(8.0, 4.0, Rotation2d.kZero);

    @BeforeEach
    void setUp() {
        HAL.initialize(500, 0);
        SimHooks.pauseTiming();
    }

    @AfterEach
    void tearDown() {
        CommandScheduler.getInstance().unregisterAllSubsystems();
        SimHooks.resumeTiming();
    }

    private static PoseObservation observation(Pose2d pose, int tagCount, double distanceMeters) {
        return new PoseObservation(pose, 1.0, tagCount, distanceMeters);
    }

    @Test
    void trustFallsWithTheDistanceSquaredAndRisesWithMoreTags() {
        assertEquals(0.1, Vision.stdDevMeters(observation(ON_THE_MARK, 1, 1.0)), 1e-9);
        assertEquals(0.9, Vision.stdDevMeters(observation(ON_THE_MARK, 1, 3.0)), 1e-9);
        assertEquals(0.45, Vision.stdDevMeters(observation(ON_THE_MARK, 2, 3.0)), 1e-9);
    }

    @Test
    void answersThatCannotBeRightAreRefusedWithAReason() {
        Pose2d inTheParkingLot = new Pose2d(-2.0, 4.0, Rotation2d.kZero);

        assertEquals(Verdict.ACCEPTED, Vision.judge(observation(ON_THE_MARK, 1, 2.0), 0.0));
        assertEquals(Verdict.NO_TAG, Vision.judge(observation(Pose2d.kZero, 0, 0.0), 0.0));
        assertEquals(Verdict.OFF_THE_FIELD, Vision.judge(observation(inTheParkingLot, 1, 2.0), 0.0));
        assertEquals(Verdict.SPINNING, Vision.judge(observation(ON_THE_MARK, 1, 2.0), -7.0));
    }

    @Test
    void onlyAcceptedAnswersReachTheListener() {
        FakeVisionIO io = new FakeVisionIO();
        io.observations = new PoseObservation[] {
            observation(Pose2d.kZero, 0, 0.0),   // a picture with no tag in it
            observation(ON_THE_MARK, 1, 2.0)
        };
        List<Pose2d> heard = new ArrayList<>();
        Vision vision = new Vision(
            io, () -> ON_THE_MARK, () -> 0.0, (pose, timestampSeconds, stdDevMeters) -> heard.add(pose));

        vision.periodic();

        assertEquals(List.of(ON_THE_MARK), heard);
    }

    @Test
    void theClosestTagWinsAndIsForgottenAfterHalfASecond() {
        FakeVisionIO io = new FakeVisionIO();
        io.tagIds = new int[] {3, 4, 99};   // there is no tag 99 on the field
        Vision vision = new Vision(io, () -> ON_THE_MARK, () -> 0.0, (pose, timestampSeconds, stdDevMeters) -> {});

        vision.periodic();
        // Tag 4 is nearly straight ahead of the mark. Tag 3 is about 0.4 m to its left.
        assertEquals(4.035, vision.getTagInView().orElseThrow().getY(), 0.001);

        io.tagIds = new int[0];
        SimHooks.stepTiming(0.3);
        vision.periodic();
        assertTrue(vision.getTagInView().isPresent(), "0.3 s is still fresh");

        SimHooks.stepTiming(0.3);
        vision.periodic();
        assertTrue(vision.getTagInView().isEmpty(), "0.6 s is too old");
    }

    @Test
    void aSilentCameraRaisesTheWarning() {
        FakeVisionIO io = new FakeVisionIO();
        Vision vision = new Vision(io, () -> ON_THE_MARK, () -> 0.0, (pose, timestampSeconds, stdDevMeters) -> {});

        vision.periodic();
        assertFalse(vision.isSilentAlertOn());

        io.connected = false;   // somebody pulled the cable
        vision.periodic();
        assertTrue(vision.isSilentAlertOn());
    }
}
```

The `heard` list is a listener made of one line. Nobody had to build a drive to test the camera's rules. That is what Section 34.5 was for.

And one at the end of `DriveTest`, with an import of `edu.wpi.first.wpilibj.Timer`:

```java
    @Test
    void aCameraAnswerPullsThePlaceButNeverTheHeading() {
        Drive drive = new Drive(
            new FakeGyroIO(), new FakeModuleIO(), new FakeModuleIO(), new FakeModuleIO(), new FakeModuleIO());
        drive.periodic();
        drive.resetPose(new Pose2d(8.0, 4.0, Rotation2d.kZero));
        drive.periodic();

        // As unsure as the wheels: the pull is 0.1 / (0.1 + 0.1), so half of the way (Section 31.4).
        Pose2d seen = new Pose2d(8.4, 4.0, Rotation2d.fromDegrees(30.0));
        drive.addVisionMeasurement(seen, Timer.getTimestamp(), DriveConstants.WHEELS_STD_DEV_METERS);

        assertEquals(8.2, drive.getPose().getX(), 1e-6);
        assertEquals(0.0, drive.getHeading().getDegrees(), 1e-6);
    }
```

### Job C: three tests

```java
package frc.robot.commands;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import edu.wpi.first.hal.HAL;
import edu.wpi.first.math.geometry.Pose2d;
import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.math.kinematics.ChassisSpeeds;
import edu.wpi.first.wpilibj2.command.CommandScheduler;
import frc.robot.subsystems.drive.Drive;
import frc.robot.subsystems.drive.GyroIO;
import frc.robot.subsystems.drive.ModuleIOSim;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

/** The hand math of Section 34.6, and the one thing the command must never do. */
class AlignToTagTest {
    private static final Pose2d TAG = new Pose2d(11.3, 4.0, Rotation2d.k180deg);

    @AfterEach
    void tearDown() {
        CommandScheduler.getInstance().unregisterAllSubsystems();
    }

    @Test
    void theGoalIsInFrontOfTheTagFacingIt() {
        Pose2d goal = AlignToTag.goalInFrontOf(TAG);

        assertEquals(11.3 - AlignToTag.STOP_DISTANCE_METERS, goal.getX(), 1e-9);
        assertEquals(4.0, goal.getY(), 1e-9);
        assertEquals(0.0, goal.getRotation().getDegrees(), 1e-9);
    }

    @Test
    void farAwayItIsCappedAndCloseUpItSlowsDown() {
        Pose2d goal = new Pose2d(10.0, 4.0, Rotation2d.kZero);

        ChassisSpeeds far = AlignToTag.speedsToward(goal, new Pose2d(8.0, 4.0, Rotation2d.kZero));
        assertEquals(AlignToTag.TOP_SPEED_METERS_PER_SECOND, far.vxMetersPerSecond, 1e-9);

        // 10 cm to go, sideways, and 10 degrees to turn.
        ChassisSpeeds close = AlignToTag.speedsToward(goal, new Pose2d(10.0, 3.9, Rotation2d.fromDegrees(10.0)));
        assertEquals(0.0, close.vxMetersPerSecond, 1e-9);
        assertEquals(AlignToTag.DRIVE_KP * 0.1, close.vyMetersPerSecond, 1e-9);
        assertEquals(-AlignToTag.TURN_KP * Math.toRadians(10.0), close.omegaRadiansPerSecond, 1e-9);
    }

    @Test
    void withNoTagInViewItEndsAtOnceAndDoesNotMove() {
        HAL.initialize(500, 0);
        Drive drive = new Drive(
            new GyroIO() {}, new ModuleIOSim(), new ModuleIOSim(), new ModuleIOSim(), new ModuleIOSim());
        AlignToTag command = new AlignToTag(drive, Optional::empty);

        command.initialize();
        command.execute();

        assertTrue(command.isFinished());
        drive.periodic();
        assertEquals(0.0, drive.getChassisSpeeds().vxMetersPerSecond, 1e-9);
    }
}
```

The last one is about safety: no tag, no movement.

### Two for the whole robot

These go into `PathFollowingTest`, after the merge, because they need all three parts. They also need more freedom than the helper method `driveAuto` gives them. So first, split it into two: one method that builds the robot, and one that drives it. Add imports of `edu.wpi.first.wpilibj2.command.Command` and `assertTrue`, and replace `driveAuto` with these:

```java
    /** A whole simulated robot, after its first loop, so that the odometry has started (Section 31.6). */
    private static RobotContainer simulatedRobot() {
        RobotContainer robotContainer = new RobotContainer(RobotMode.SIM);
        CommandScheduler.getInstance().run();
        return robotContainer;
    }

    /** Run one command in the simulator, and return where the robot believed it was after every loop. */
    private static List<Pose2d> drive(RobotContainer robotContainer, Command command, double seconds) {
        CommandScheduler.getInstance().schedule(command);

        List<Pose2d> poses = new ArrayList<>();
        for (double time = 0.0; time < seconds; time += LOOP_SECONDS) {
            CommandScheduler.getInstance().run();
            poses.add(robotContainer.getPose());
            SimHooks.stepTiming(LOOP_SECONDS);
        }
        return poses;
    }
```

Now the two old tests that used `driveAuto`:

```java
    @Test
    void outAndBackComesHome() {
        RobotContainer robotContainer = simulatedRobot();
        List<Pose2d> poses = drive(robotContainer, robotContainer.pathAuto("Out And Back"), 9.0);

        assertPose(9.5, 5.5, -90.0, poses.get(205));   // 4.1 s in: waiting at the corner
        assertPose(8.0, 4.0, 0.0, poses.get(poses.size() - 1));
    }

    @Test
    void onRedTheSameAutoIsTurnedAround() {
        DriverStationSim.setAllianceStationId(AllianceStationID.Red1);
        DriverStationSim.notifyNewData();

        RobotContainer robotContainer = simulatedRobot();
        // The camera sees where the pretend robot really is, so put it at red's start (Section 34.10).
        robotContainer.getPretendRobot().placeAt(new Pose2d(8.54, 4.07, Rotation2d.k180deg));
        List<Pose2d> poses = drive(robotContainer, robotContainer.pathAuto("Out And Back"), 9.0);

        // Section 32.8: half a turn around the middle of the field.
        assertPose(8.54, 4.07, 180.0, poses.get(0));   // the start, right after the reset
        assertPose(7.04, 2.57, 90.0, poses.get(205));
        assertPose(8.54, 4.07, 180.0, poses.get(poses.size() - 1));
    }
```

And the two new ones, below them:

```java
    @Test
    void aRobotPutDownInTheWrongPlaceStillComesHome() {
        RobotContainer robotContainer = simulatedRobot();
        // 20 cm to the right of the mark (Section 32.9, Step 5). Nobody tells the robot.
        robotContainer.getPretendRobot().placeAt(new Pose2d(8.0, 3.8, Rotation2d.kZero));

        drive(robotContainer, robotContainer.pathAuto("Out And Back"), 9.0);

        // Not where it believes it is: where it REALLY is.
        assertPose(8.0, 4.0, 0.0, robotContainer.getPretendRobot().getTruePose());
    }

    @Test
    void straightOutThenAlignStopsInFrontOfTheTag() {
        RobotContainer robotContainer = simulatedRobot();
        Command auto = robotContainer.straightOutThenAlign();

        drive(robotContainer, auto, 8.0);

        // Tag 4 is at (11.31, 4.04), so the goal is 1.2 m closer to us.
        assertPose(10.11, 4.04, 0.0, robotContainer.getPretendRobot().getTruePose());
        assertTrue(auto.isScheduled(), "it should be holding still now");
    }
```

Look at what these two check. It is not `getPose()`, which is what the robot **believes**. It is `getTruePose()`. Every test since Chapter 31 has asked the robot whether it did a good job. These two ask the floor.

Run everything. You should have **69 tests**: 53 old ones, three in `VisionIOLimelightTest`, two in `VisionIOSimTest`, five in `VisionTest`, one more in `DriveTest`, three in `AlignToTagTest`, and two more in `PathFollowingTest`.

### Make them fail

Break each of these, see which test notices, and put it back:

1. In `VisionIOLimelight`, delete the part of the timestamp that subtracts the latency.
2. In `VisionIOLimelight`, send `heading.getRadians()` to the camera.
3. In `Vision.judge`, replace `observation.tagCount() == 0` with `false`. An answer of (0, 0) is exactly on the edge of the field, so `OFF_THE_FIELD` does not catch it. What would the robot do, each time it looks at an empty wall?
4. In `Drive.addVisionMeasurement`, replace `Double.POSITIVE_INFINITY` with `stdDevMeters`.
5. In `RobotContainer`, replace `drive::addVisionMeasurement` with `(pose, timestampSeconds, stdDevMeters) -> {}`, a listener that does not listen. How many tests notice? Which of the 69 would have noticed without the two for the whole robot?

Numbers 1, 2, and 4 each turn exactly one test red. The third and the fifth turn two. For the last one, both of them are the tests for the whole robot. Without those, a robot that ignores its camera would have a green check on GitHub.

Push, and open a pull request from `vision` into `main`. The reviewer checks: both maps are the same field; the timestamp subtracts the latency; the heading's trust is infinite; no `Optional::empty` or `new VisionIO() {}` is left where a real one belongs (the one for REPLAY stays); the vision table is on the fact sheet; and GitHub is green.

---

## 34.11 What You Built

- **A robot that knows where it is**, and does not have to take your word for it.
- **An IO layer for a camera**: a real one, a pretend one, and a fake one, with the same shape.
- **A judge** with three rules and one formula, and a log that says why.
- **An align button** that drives by the pose, so it survives a tag that is hidden for a moment.
- **A simulator with a truth of its own**, so that a test can ask whether the robot is right, and not only whether it is confident.
- **Sixty-nine tests.**

Look back for a moment. In Chapter 27, this robot was a box of parts with a light that you could turn orange. Since then, your team has found eight motors on a CAN bus, worked out swerve math on paper, driven it from the driver's point of view, taught it where it is, drawn paths for it, measured its motors, and given it eyes. This is a real FRC drivetrain, and there is nothing in its code that you have not written or read.

> **What comes next**
>
> What it cannot do yet is **score**. It has no arm, no elevator, no shooter: nothing that touches a game piece. In Section VII, you move to a full competition robot. Its drivetrain works like this one, and the new questions are about everything that sits on top.

---

## Chapter Summary

> **What you learned in Chapter 34**
>
> * Wheels are smooth and drift. Cameras are jumpy and do not. **Blend them**, and each one covers for the other.
> * An **AprilTag** only says its ID. A **map** of the field turns that into a place. The camera and your code must use the same map.
> * Robot = tag minus the arrow to the tag, **turned by the heading**. A wrong heading swings the robot around the tag: error = distance × angle in radians.
> * **MegaTag2** takes the heading from your gyro, so the camera may never pull the heading. Start still comes first.
> * Refuse what cannot be right. Trust the rest by **distance squared**, divided by the number of tags.
> * An answer is about the moment when the picture was **taken**. Subtract the latency.
> * Aligning by the **pose** keeps working when the tag is hidden. Aligning by the picture does not.
> * Agree on the **interface** first, and three people can work at once. After the merge, search for placeholders, and test the parts **together**.
> * New Java: a **functional interface** of your own, for a callback with three values, and **`ArrayList`**, a list that grows.

---

## Exercises

### Practice

**1. Where am I?** Tag 4 is at (11.31, 4.04). Work out the robot's place from what the camera sees. The first row is done.

| Heading | Tag is ahead by | Tag is to the left by | Robot x | Robot y |
|---|---|---|---|---|
| 0 | 2.00 | 0.50 | 9.31 | 3.54 |
| 0 | 3.00 | -0.40 | | |
| 90 | 0.50 | -2.00 | | |
| -30 | 2.00 | 1.00 | | |

In the third row, the robot faces 90 degrees, and the tag is 2 meters to its right. Could a camera at the front really see it?

**2. How much pull?** Fill in the table, with 0.1 for the wheels. The pose says x = 8.00.

| Tags | Distance (m) | Camera says x | Standard deviation | Pull | New x |
|---|---|---|---|---|---|
| 1 | 2 | 8.30 | 0.4 | 20% | 8.06 |
| 1 | 1 | 8.30 | | | |
| 1 | 4 | 8.30 | | | |
| 2 | 4 | 8.30 | | | |

How many tags would you need at 4 meters to be trusted as much as one tag at 2 meters?

**3. Judge them.** The robot stands still, unless it says otherwise. For each answer, name the verdict, and say what might have caused it.

1. x = 0.0, y = 0.0, no tags
2. x = 17.2, y = 4.0, one tag, 5 meters away
3. x = 3.1, y = 6.6, one tag, 2 meters away, and the wheels say (8.0, 4.0)
4. x = 8.1, y = 4.0, two tags, while the robot spins at 400 degrees per second

One of them is `ACCEPTED`, although it is almost 6 meters from where the wheels put the robot. Is that a hole in our rules? Give one reason for a new rule, and one against it.

**4. A new rule.** Write the verdict `TOO_FAR`: refuse an answer that is built on **one** tag more than 4 meters away. Two tags at the same distance are fine. Write the test first, with three cases: one tag at 3.9 meters, one at 4.1, and two at 4.1. Then add the rule to `judge`.

**5. A listener for the driver.** Write a functional interface `TagListener` with one method, `tagSeen(int id, double distanceMeters)`. Write a small class `NearTagLight` with a constructor that takes a `Runnable`, and a method with the same shape as `tagSeen` that runs the `Runnable` when a tag is closer than 1.5 meters. Test it with a lambda or a list, without a robot. Could you have used `BiConsumer` instead? What would you lose?

**6. Tune without driving.** Run the simulator for half a minute, standing still on the mark, and stop it. Then replay that log three times (Section 25.9), with `STD_DEV_AT_ONE_METER` at 0.01, 0.1, and 1.0. In AdvantageScope, compare `ReplayOutputs` > `Drive` > `Pose` in the three replays. Which one shakes? Which one takes too long to find the robot at the start? Put the 0.1 back, and set `SIM_MODE` back to `SIM`.

### Build (Mini Swerve)

Give the Mini Swerve eyes.

1. Together, on branch `vision`: `VisionIO` and `VisionConstants` (Section 34.6, Step 1).
2. On three branches: the eyes, the judge, and the hands, each with its own tests (Section 34.6). 58, 59, and 56 green tests.
3. Merge all three. Solve the conflicts, find the placeholder, and add the two tests for the whole robot: **69 tests, all green** (Section 34.7).
4. In the simulator: the robot finds itself, drifts with the camera off, gets fooled by a wrong heading, and lines up with a tag (Section 34.8).
5. Mount the camera, set it up, and hang tag 4 (Section 34.9, Steps 1 to 3).
6. Robot disabled: compare the camera with the tape, and put the table on the fact sheet (Steps 4 and 5).
7. On the floor: hold X from five places, and then the experiment, with the camera off and on (Steps 6 to 8).
8. Open the pull request from `vision` into `main`, have a teammate from **another** team review it against Section 34.10's checklist, wait for green, and merge.
9. Tag the release (see Git, below).

When the robot starts 20 centimeters off its mark and comes home anyway, the Mini Swerve is finished.

> **Checkpoint**
>
> Stuck, or did the build stop working and you cannot find why? Ask your mentor for the **Chapter 34 checkpoint**: a known-good copy of the project at the end of this chapter. Do not copy it over your work. Compare it with yours, file by file (in VS Code, right-click a file and choose **Select for Compare**, then right-click yours and choose **Compare with Selected**), find the difference, and fix your own code. Then commit as usual. The camera position in the checkpoint is an example. **Yours belongs to your robot.**

### Reflect

Answer in 2 to 3 sentences each, and add your answers to `reflections.md`:

1. Why is the camera never allowed to change the heading, although its answer has one in it?
2. With the camera off, `Out And Back` comes home perfectly on worn wheels, and `Straight Out` does not. Why? What does that say about how to test odometry?
3. We trust the camera less when the tag is far away. Why with the distance **squared**?
4. `AlignToTag` asks for the tag once, and then drives by the pose. What happens if somebody walks through the picture? What would happen if it drove by the picture instead?
5. After the third merge, 67 tests were green, and the align button did nothing. How can both be true? What kind of test was missing?
6. A teammate wants to refuse every answer that is more than 1 meter from the current pose, "to be safe." Describe a match in which that rule leaves the robot lost until the end.

If any answer feels shaky, re-read Sections 34.3, 34.4, and 34.7.

### Git

Look at what you made together:

```bash
git log --oneline --graph -15
```

You should see two branches leave the contract commit and come back. Where is the third? The first merge was a fast-forward, so Person A's commit sits right on the main line. Find the commit where each person's work arrived.

When the pull request is merged, and the robot has done its last run, give this version a name, as you did for the Explorer in Chapter 26:

```bash
git checkout main
git pull
git tag -a v1.0.0 -m "Mini Swerve 1.0.0: drives, follows paths, and sees where it is"
git push origin v1.0.0
```

Then make a GitHub release from the tag. Put your before and after table into its notes. A year from now, that table will say more about this robot than any code.

### Collab: The Three-Person Lab

Sections 34.6 and 34.7 **are** the lab. This is how to run it:

1. **Before you split up:** each person says in one sentence what they will hand to the others. If two sentences do not fit together, change the contract, not the plan.
2. **While you work:** nobody edits another person's files. If you need something from another job, write a placeholder with a `TODO`, and tell them.
3. **At the merge:** the person whose code is on the **other** side of the conflict explains it before anybody clicks a button. The person who wrote it does not type.
4. **After the merge:** each person tests somebody else's part in the simulator. A tests the button, B tests the camera, and C tests the switch.

Then answer together: which conflict could you have avoided? Which mistake did Git **not** show you? Write one rule for your team into the project's `README.md`.

Four people on the team? The fourth is the **integrator**. They write the two tests for the whole robot while the others work. On their own branch these cannot even compile, so they have to read the contract very carefully. That is a real job on real teams.

### Explore

- **PhotonVision.** Not every team has a Limelight. PhotonVision is free, and it runs on a small computer with a camera that you choose. Read how it finds a pose. In your project, which files would have to change, and which would not notice?
- **Two cameras.** What would `Vision` need for a second camera, at the back? Look at AdvantageKit's vision template, which takes any number of them.
- **MegaTag1.** Limelight also publishes `botpose_wpiblue`, which works out the heading from the tags alone. When would that be useful? Think of a robot that has just been switched on, and nobody has pressed Start.
- **The gyro inside.** If you have a Limelight 4, read about its IMU modes. What is mode 1 for, and why would you use it while the robot is disabled?
- **Watch a match.** Find a video of a strong team's autonomous routine. When does the robot slow down near a goal? Is it looking at a tag?

---

> **Additional Resources**
>
> * **Limelight MegaTag2**: [docs.limelightvision.io](https://docs.limelightvision.io/docs/docs-limelight/pipeline-apriltag/apriltag-robot-localization-megatag2) how the camera uses your heading, and what a Limelight 4 can do with its own gyro
> * **Limelight NetworkTables API**: [docs.limelightvision.io](https://docs.limelightvision.io/docs/docs-limelight/apis/complete-networktables-api) every topic, and what each number in the list means
> * **Limelight Downloads**: [docs.limelightvision.io](https://docs.limelightvision.io/docs/resources/downloads) the field maps, the camera's software, and which events use which field
> * **WPILib: What Are AprilTags?**: [docs.wpilib.org](https://docs.wpilib.org/en/stable/docs/software/vision-processing/apriltag/apriltag-intro.html) how a tag is read, and a good explanation of ambiguity
> * **FIRST 2026 AprilTag Images and User Guide**: [firstfrc.blob.core.windows.net](https://firstfrc.blob.core.windows.net/frc2026/FieldAssets/2026-apriltag-images-user-guide.pdf) the tags to print, at the right size
> * **AdvantageKit Vision Template**: [docs.advantagekit.org](https://docs.advantagekit.org/getting-started/template-projects/vision-template) the same three parts as yours, for Limelight and PhotonVision, and for many cameras
> * **PhotonVision**: [docs.photonvision.org](https://docs.photonvision.org/en/latest/) the free alternative, with a simulator that draws the camera's picture

---

*Next up, Chapter 35: Mechanisms and Subsystems. The robot knows where it is and goes where you want. Next, you give it something to do when it gets there.*

# Chapter 38: AdvantageKit on the Competition Robot

You know how to log, and you know how to replay. You learned both on the XRP, in Chapters 17 and 25, and every robot since then has written a log. So why is there one more chapter about it?

Because of a number. A match lasts two and a half minutes, and in that time our robot keeps track of more than three hundred fields, fifty times a second. A team plays ten or twelve matches in a weekend, with maybe fifteen minutes between two of them that are free for looking at a log. On the XRP, you had one question and one evening. Now you have twelve matches, no time, and you do not even know yet what to ask.

This chapter does not teach the robot anything new. It builds the tools **around** the robot: a match that plays itself, a replay that starts with one command, a check that says whether the log caught everything, and a report that fits on one page.

By the end of this chapter, your team will have:

- a log that knows which commands ran, how often, and when the driver said "something is wrong,"
- a whole practice match that plays itself in a few seconds, with a planted problem in it,
- replay without changing a line of code and without a checkbox,
- a small library of your own that reads a log file in Java,
- a check that compares every output of the robot with its replay,
- a one-page report for every match,
- the answer to "who eats our battery?", for matches that were played before you asked,
- and 122 green tests, one of which plays a whole match and replays it.

On the Java side, you will meet the **`Map`**, which is a phone book, and its cousin that keeps itself sorted. You will also write programs that run on your laptop and never see a robot.

> **What is new here, and what is not**
>
> Go back if one of these is hazy: inputs and outputs (Section 17.3), what replay does and the bubble around it (Sections 25.6, 25.9, and 25.11), and getting logs off a roboRIO (Section 27.11). This chapter uses all of them and explains none of them again.

> **How to split this chapter**
>
> Four meetings.
>
> | Meeting | Sections | Where | Ends with |
> |---|---|---|---|
> | 1 | 38.1 to 38.4 | A laptop | A match that played itself, and its replay |
> | 2 | 38.5 to 38.7 | A laptop | A replay check, and a report on one page |
> | 3 | 38.8 and 38.9 | A laptop | 122 green tests, and a pull request |
> | 4 | 38.10 | The robot, or the practice field | A report on your own robot |

---

## 38.1 Fifteen Minutes

The robot comes back from the field. The driver says: "The eject button is broken. I pressed it three times, and nothing came out." The next match is in fifteen minutes.

There are three ways to spend them.

1. **Believe it.** Somebody swaps the operator's controller. The next match starts, and nothing comes out.
2. **Open the log.** You have three hundred fields in front of you. You know that something happened "somewhere in the middle." You scroll.
3. **Ask the log.** You type one command. One page tells you how often the command `Eject` started, which warnings were on and for how long, and the exact second when the driver was annoyed. **Then** you open AdvantageScope, at that second, and look at three fields.

The third way needs work, and you have to do it before the event. The questions are nearly the same after every match, and that is what makes them a job for a program:

| Question | Where the answer is |
|---|---|
| Which code was this? | The metadata, since Chapter 25 |
| Did every button do its job? | Which commands started, and how often |
| What did the robot complain about? | The alerts |
| When was it? | A mark that the driver has set |
| Is the battery fine? | The battery's volts, and the current of each mechanism |
| Did the program keep up? | The time that each loop took |
| Can we trust the log for a replay? | Only a replay can tell |

Some of these are in our logs already. Two are missing. We start with those.

---

## 38.2 What the Log Already Knows

Open any log of the Competition Bot in AdvantageScope and look for what **you** never logged. AdvantageKit writes a good part of it by itself:

| Table | What is in it |
|---|---|
| `DriverStation` | Every button and stick, the mode, the alliance, and at an event also its name and the match number |
| `SystemStats` | The battery's volts, brownouts, the roboRIO's own currents, and the state of the CAN bus |
| `PowerDistribution` | The current of every single breaker, on a real robot |
| `RadioStatus` | What the radio says about its connection, on a real robot |
| `RealOutputs` > `Alerts` | Every alert, as text, for as long as it is showing |
| `RealOutputs` > `Console` | Everything that was printed |
| `RealOutputs` > `LoggedRobot` | How many milliseconds each loop took |

That is a lot for free. But two things are missing, and both are about **people**: what did they ask for, and when were they unhappy?

### Which commands ran?

In Section 25.4, the Explorer wrote every command into the log with a method called `logCommands()`. When we started over with the Mini Swerve, that method stayed behind, and nobody noticed. It happens with every new project. We get it back now, and we make it better.

The old version had a hole, and we knew about it. A log keeps **one** value per loop for every field. A command that starts and ends in the same loop, such as `Reset Pose`, writes `true`, and then `false` over it. In the log, it looks as if it had never run. So this time, we also **count**: every start makes a number one bigger, and a number does not go back.

For that, we need one number for each command, and we do not know how many commands there will be, or what they are called.

### New Java: `Map`

You have used an array and a `List`. In both, you find a thing by its **position**: number 0, number 1, number 2. Now we want to find a number by a **name**. That is what a phone book does. In Java, it is called a **`Map`**:

```java
Map<String, Integer> starts = new HashMap<>();

starts.put("Eject", 1);              // write down: "Eject" -> 1
starts.get("Eject");                 // look it up: 1
starts.put("Eject", 2);              // the same name again: the old number is gone
starts.get("Pick Up");               // null: nobody of that name in here
starts.getOrDefault("Pick Up", 0);   // the same question, with an answer for that case: 0
```

- The thing you look up is the **key**. What you find is the **value**. `Map<String, Integer>` means "the keys are texts, and the values are whole numbers." A collection cannot hold a plain `int`, so we write its big brother, `Integer`.
- Every key is in there **at most once**. Two people can have the same phone number, but one name has one entry.
- **`Map`** is an interface: a promise about what it can do. **`HashMap`** is a class that keeps the promise. You know that split from your IO layers.

Counting needs three steps: look up the old number, use 0 if there is none, and write back one more. That is so common that `Map` has a method for it:

```java
starts.merge("Eject", 1, Integer::sum);
```

Read it as: "Put in a 1 for `Eject`. If there is a number already, combine the two with `sum`." The first time, the result is 1. Then 2, and then 3.

> **A `HashMap` has no order**
>
> Section 25.6 warned you about going through a `HashMap` in a loop, because the order can be different in every run, and that breaks replay. Looking up **one** key is harmless. Our `starts` is never gone through. If you need an order, there is `TreeMap`, and you will meet it in Section 38.5.

### Counting

Add this method to `RobotContainer`, after the constructor:

```java
    /** Write into the log when each command runs (Chapter 25), and how often each one has started. */
    private static void logCommands() {
        Map<String, Integer> starts = new HashMap<>();
        CommandScheduler scheduler = CommandScheduler.getInstance();
        scheduler.onCommandInitialize(command -> {
            starts.merge(command.getName(), 1, Integer::sum);
            Logger.recordOutput("CommandStarts/" + command.getName(), starts.get(command.getName()));
            Logger.recordOutput("Commands/" + command.getName(), true);
        });
        scheduler.onCommandFinish(command -> Logger.recordOutput("Commands/" + command.getName(), false));
        scheduler.onCommandInterrupt(command -> Logger.recordOutput("Commands/" + command.getName(), false));
    }
```

Call it in the last line of the constructor, after `configureBindings();`:

```java
        logCommands();
```

It needs a few new imports: `java.util.HashMap`, `java.util.Map`, `org.littletonrobotics.junction.Logger`, and `edu.wpi.first.wpilibj2.command.CommandScheduler`.

`starts` is a local variable, and the method is over long before the first command starts. The lambda keeps the map alive, because it still uses it.

### Give everything a name

A report full of `SequentialCommandGroup` helps nobody. That is what a command is called if you do not name it. In Chapter 36, the names of our three routines were on the menu, but not on the commands. A small method does both, so that they cannot drift apart. In `RobotContainer`:

```java
    /** Put a routine on the menu, and give the command the same name, for the log (Section 38.2). */
    private void addRoutine(String name, Side... sides) {
        autoChooser.addOption(name, autoRoutines.firstPieceThen(sides).withName(name));
    }
```

and in `configureAutoChooser`, use it for all three:

```java
            addRoutine("First Piece");
            addRoutine("First, Left, Right", Side.LEFT, Side.RIGHT);
            addRoutine("First, Right, Left", Side.RIGHT, Side.LEFT);
```

In the constructor of `Robot`, the command that warms up PathPlanner gets a name, too:

```java
        CommandScheduler.getInstance().schedule(
            FollowPathCommand.warmupCommand().withName("Warm Up Path Following"));
```

### A button for "remember this"

The driver is the best sensor on the team, and the worst witness. "Somewhere in the middle" is all that is left after two minutes of noise. So we give them a button for the moment when something feels wrong. It does nothing to the robot. It leaves a mark in the log.

A field in `RobotContainer`:

```java
    // How often the driver has said "remember this moment" (Section 38.2).
    private int marks = 0;
```

and the button, in `configureBindings()`. In teleop, the driver's Y was still free:

```java
        // Teleop: press Y when something feels wrong. The log remembers the moment (Section 38.2).
        controller.y().and(RobotModeTriggers.teleop()).onTrue(
            Commands.runOnce(() -> {
                    marks++;
                    Logger.recordOutput("Match/Marks", marks);
                })
                .ignoringDisable(true)
                .withName("Mark"));
```

Add it to the table of buttons in the comment above, or the next person will use Y for something else:

```java
     * Teleop         Y              Mark this moment in the log
```

It counts, for the same reason as before: if it wrote `true` every time, the second mark would change nothing, and a log only stores changes.

Tell your drivers about it in one sentence: "If it does something stupid, press Y, and keep playing."

Build. Still **111 tests**, all green. Commit: `Ch38: Log commands, names, and the driver's marks`.

---

## 38.3 A Match That Plays Itself

To build tools for match logs, you need a match log. You could play a match in the simulator, with a stopwatch and a friend at the second controller. Then you change one line in your tool and need the next log. And no two of them are alike.

A computer plays better matches for this purpose: always the same, at night, and without a friend. You have every piece for that already. The tests press buttons with `XboxControllerSim`, set the mode with `DriverStationSim`, and stop the clock with `SimHooks` (Chapter 23). The difference is that this is not a test of one class. It is the **whole program**, started from its front door, `RobotBase.startRobot`, just as on the robot.

Our pretend driver has to know where the robot is, to push the sticks in the right direction. So `Robot` gets a small door, without `public`, for its own package:

```java
    /** For the practice match: whoever plays it wants to see where the robot is (Section 38.3). */
    RobotContainer getRobotContainer() {
        return robotContainer;
    }
```

Now the match. `PracticeMatch.java`, in `src/test/java/frc/robot`. It is not a test, but it must never go to the robot, and nothing in `src/test` does:

```java
package frc.robot;

import edu.wpi.first.hal.AllianceStationID;
import edu.wpi.first.hal.HAL;
import edu.wpi.first.math.MathUtil;
import edu.wpi.first.math.geometry.Pose2d;
import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.math.geometry.Translation2d;
import edu.wpi.first.networktables.NetworkTableInstance;
import edu.wpi.first.networktables.StringPublisher;
import edu.wpi.first.wpilibj.DriverStation.MatchType;
import edu.wpi.first.wpilibj.RobotBase;
import edu.wpi.first.wpilibj.simulation.DriverStationSim;
import edu.wpi.first.wpilibj.simulation.SimHooks;
import edu.wpi.first.wpilibj.simulation.XboxControllerSim;
import org.littletonrobotics.junction.Logger;

/** Plays a whole match by itself, in a few seconds, and leaves a log behind, as a real one would (Section 38.3). */
public final class PracticeMatch {
    private static final double LOOP_SECONDS = 0.02;
    private static final double TELEOP_SECONDS = 135.0;

    // Where our pretend driver goes. The right piece's place is a mirror image of the left one's (Section 36.6).
    private static final Pose2d AT_THE_RIGHT_PIECE = new Pose2d(8.90, 2.97, Rotation2d.kCW_90deg);
    private static final Pose2d AT_THE_BIN = new Pose2d(10.11, 4.04, Rotation2d.kZero);

    // A hose has come loose a little: this much air is lost in every loop, from the moment that teleop begins.
    private static final double LEAK_LITERS = 0.0016;

    private final XboxControllerSim driver = new XboxControllerSim(0);
    private final XboxControllerSim operator = new XboxControllerSim(1);
    private Robot robot;
    private double leakLiters = 0.0;
    private double teleopSeconds = 0.0;

    private PracticeMatch() {}

    /** @param args the event's name, for the log's file name. "shop" if there is none */
    public static void main(String[] args) {
        HAL.initialize(500, 0);
        new PracticeMatch().play(args.length > 0 ? args[0] : "shop");
        System.exit(0);   // the robot program would wait forever for the next loop
    }

    private void play(String eventName) {
        SimHooks.pauseTiming();   // the clock only moves when we say so, so every match is the same
        DriverStationSim.setDsAttached(true);
        DriverStationSim.setAllianceStationId(AllianceStationID.Blue1);
        DriverStationSim.setEventName(eventName);
        DriverStationSim.setMatchType(MatchType.Practice);
        DriverStationSim.setMatchNumber(7);
        DriverStationSim.notifyNewData();

        new Thread(() -> RobotBase.startRobot(() -> robot = new Robot())).start();
        SimHooks.waitForProgramStart();

        try (StringPublisher menu = NetworkTableInstance.getDefault()
                .getStringTopic("/SmartDashboard/Auto Routine/selected").publish()) {
            menu.set("First, Left, Right");
            wait(1.0);
            driver.setBackButton(true);   // on the tape mark, with a piece, and everything in its place
            wait(0.2);
            driver.setBackButton(false);
            wait(1.0);

            DriverStationSim.setAutonomous(true);
            DriverStationSim.setEnabled(true);
            wait(15.0);
            DriverStationSim.setEnabled(false);
            wait(1.0);

            DriverStationSim.setAutonomous(false);
            DriverStationSim.setEnabled(true);
            playTeleop();
            DriverStationSim.setEnabled(false);
            wait(1.0);
        }

        Logger.end();   // write the last loops, and close the log
    }

    private void playTeleop() {
        leakLiters = LEAK_LITERS;
        teleopSeconds = 0.0;

        driveTo(AT_THE_RIGHT_PIECE);
        operator.setRightBumperButton(true);   // pick up
        wait(3.0);
        operator.setRightBumperButton(false);
        driveTo(AT_THE_BIN);
        driver.setXButton(true);               // let the camera line us up
        wait(2.0);
        driver.setXButton(false);
        operator.setYButton(true);             // go up
        wait(0.2);
        operator.setYButton(false);
        wait(2.5);

        for (int attempt = 0; attempt < 3; attempt++) {
            operator.setLeftBumperButton(true);   // let go!
            wait(1.5);
            operator.setLeftBumperButton(false);
            wait(1.0);
        }
        driver.setYButton(true);   // "Remember this moment."
        wait(0.2);
        driver.setYButton(false);
        operator.setAButton(true);
        wait(0.2);
        operator.setAButton(false);

        while (teleopSeconds < TELEOP_SECONDS) {
            driveTo(AT_THE_RIGHT_PIECE);
            driveTo(AT_THE_BIN);
        }
    }

    /** Push the sticks toward this place, the way a driver does: hard when it is far, and gently at the end. */
    private void driveTo(Pose2d target) {
        for (double seconds = 0.0; seconds < 4.0 && teleopSeconds < TELEOP_SECONDS; seconds += LOOP_SECONDS) {
            Pose2d now = robot.getRobotContainer().getPretendRobot().getTruePose();
            Translation2d way = target.getTranslation().minus(now.getTranslation());
            double turn = target.getRotation().minus(now.getRotation()).getRadians();
            // The robot squares what the sticks say, so we take the root. Forward and left are negative on a controller.
            double push = Math.sqrt(MathUtil.clamp(2.0 * way.getNorm(), 0.0, 1.0));
            driver.setLeftY(-push * way.getAngle().getCos());
            driver.setLeftX(-push * way.getAngle().getSin());
            driver.setRightX(-Math.copySign(Math.sqrt(MathUtil.clamp(Math.abs(turn), 0.0, 1.0)), turn));
            wait(LOOP_SECONDS);
        }
        driver.setLeftY(0.0);
        driver.setLeftX(0.0);
        driver.setRightX(0.0);
    }

    /** Let the robot program run for this long. */
    private void wait(double seconds) {
        long loops = Math.round(seconds / LOOP_SECONDS);
        for (long i = 0; i < loops; i++) {
            if (leakLiters > 0.0) {
                robot.getRobotContainer().getPretendAir().use(leakLiters);
            }
            DriverStationSim.notifyNewData();
            SimHooks.stepTiming(LOOP_SECONDS);
            teleopSeconds += LOOP_SECONDS;
        }
    }
}
```

It is long, but it reads like a script:

- **`main`** first wakes up WPILib's hardware layer with `HAL.initialize`, as your tests do. At the end, `System.exit(0)` stops everything, because a robot program never ends by itself.
- **`play`** sets the scene. The Driver Station is connected, we are Blue 1, and it is Practice match 7 at an event called "shop." It starts the robot in a second **thread**: a second worker in the same program. The robot is the one worker, and the script is the other. The robot waits for the clock, and only the script moves the clock.
- Then comes a match: 15 seconds of "First, Left, Right," a pause of one second, and 135 seconds of teleop.
- **`driveTo`** is our driver. It looks where the robot really is, and pushes the sticks toward the goal: all the way when it is far, and less when it is close. That is a proportional controller, from Chapter 15.
- **`wait`** lets the robot run, one loop at a time.
- **`Logger.end()`** writes the last lines into the log, and closes the file.

And somebody has forgotten something. From the start of teleop, `LEAK_LITERS` leaves the tank in every loop. A tube has come a little loose. **You** know that, because you have just typed it. The driver does not, and neither does the operator. The question for the rest of this chapter is whether the log will tell them.

### Start it

Gradle starts your tests and your simulator, and it can start this, too. At the very end of `build.gradle`:

```groovy
task(practiceMatch, type: JavaExec) {
    dependsOn "extractReleaseNative"
    mainClass = "frc.robot.PracticeMatch"
    classpath = sourceSets.test.runtimeClasspath
    systemProperty "java.library.path", file("build/jni/release").path
}
```

A **task** is something that Gradle can do for you: "run this class, with these libraries." The lines with `extractReleaseNative` and `java.library.path` are for the parts of WPILib that are not written in Java. They have to be unpacked, and Java has to know where they are.

In VS Code, open **Terminal** > **New Terminal**. You have seen this command in your CI file:

```bash
./gradlew practiceMatch
```

> **"JAVA_HOME is not set"**
>
> Then this terminal does not know where WPILib keeps its Java. Open the Command Palette, choose **WPILib: Run a command in Gradle**, and type only `practiceMatch`. That works for every Gradle command in this chapter.

Within half a minute, two and a half minutes of match are over. (The very first time takes longer, because Gradle has to wake up.) In your `logs` folder is a new file. Its name ends with `_shop_p7.wpilog`: the event, and Practice match 7. That is what the files on your USB stick will look like at a real event, with a `q` for qualification matches. AdvantageKit takes both from the Driver Station.

Open it in AdvantageScope. Look at `RealOutputs` > `CommandStarts` > `Eject`. It goes to 1, 2, and 3. And look at `RealOutputs` > `PretendGame` > `Score`: 2 at the end of autonomous, and 2 at the end of the match. The operator is right. Nothing came out.

Commit: `Ch38: A practice match that plays itself`.

---

## 38.4 Replay, Without Touching the Code

This is how you have replayed a log until now: change `SIM_MODE` to `REPLAY`, uncheck the simulator's extensions, open the log in AdvantageScope, simulate, and **change it all back**. If you forget the last step, the next person's simulator does nothing, and nobody knows why. In fifteen minutes between two matches, somebody will forget it.

The code should not have to change, because nothing about the **robot** is different. Only the question is. So the question should come from outside.

AdvantageKit already has a door for that. When it looks for a log to replay, it first looks at an **environment variable** named `AKIT_LOG_PATH`. An environment variable is a small note that whoever starts a program can pin to it. The program can read it with `System.getenv`, which returns `null` if there is no such note.

If somebody hands us a log, they want a replay. In `Constants`:

```java
    // What to be when the program is NOT on a roboRIO: SIM, or REPLAY if somebody hands us a log (Section 38.4).
    public static final RobotMode SIM_MODE = System.getenv("AKIT_LOG_PATH") == null ? RobotMode.SIM : RobotMode.REPLAY;
```

The next line, with `RobotBase.isReal()`, stays as it is. A roboRIO is always `REAL`, whatever is pinned to it.

Now a Gradle task that pins the note. In `build.gradle`, put this **above** `practiceMatch`:

```groovy
// Logs, from the command line (Chapter 38). They work on the newest log, or on the one after -Plog.
def newestLog = fileTree("logs").matching {
    include "*.wpilog"
    exclude "*_replay*.wpilog"
}.files.max { it.lastModified() }
def logPath = project.findProperty("log") ?: newestLog?.path ?: "none"
```

and this **below** it:

```groovy
task(replay, type: JavaExec) {
    dependsOn "extractReleaseNative"
    mainClass = ROBOT_MAIN_CLASS
    classpath = sourceSets.main.runtimeClasspath
    systemProperty "java.library.path", file("build/jni/release").path
    environment "AKIT_LOG_PATH", logPath
}
```

This is Groovy, the language of Gradle. It is close enough to Java to read it. `newestLog` is the newest `.wpilog` in the folder `logs` that is not a replay itself. `?:` means "or, if there is none." So `logPath` is the file that you name, or else the newest one, or else the word "none."

The task `replay` starts your normal robot program, not the test version, and hands it the log. There is no simulator window and no Driver Station here, so there is nothing to uncheck.

```bash
./gradlew replay
```

Look for these lines:

```text
[AdvantageKit] Replaying log from AKIT_LOG_PATH environment variable: "...akit_26-12-29_06-00-14_shop_p7.wpilog"
[AdvantageKit] Logging to "...akit_26-12-29_06-00-14_shop_p7_replay.wpilog"
Robot mode: REPLAY
```

Before long, it is done. There is a second file next to the first, with `_replay` in its name. If AdvantageScope is open, it shows the new file by itself.

For a log that is not the newest one, say which. The quotes matter in Windows PowerShell:

```bash
./gradlew replay "-Plog=logs/akit_26-12-29_06-00-14_shop_p7.wpilog"
```

If the `logs` folder is empty, there is nothing to replay, and you get an error about a file called "none."

> **Is it still the same robot?**
>
> Simulate Robot Code, as always, still gives you `SIM`. Nobody pins a note there. And your tests do not notice anything: 111, all green.

> **"Loop time of 0.02s overrun"**
>
> You may see this in the terminal. WPILib is timing your laptop, and your laptop is busy. In a replay, ignore it.

Commit: `Ch38: Replay with one command`.

---

## 38.5 Reading a Log in Java

AdvantageScope is wonderful for **looking**. It cannot answer "how often," "for how long," and "is this the same as that, for all of these fields?" For these, we need a program that reads the log.

WPILib has a class that opens a `.wpilog` file, `DataLogReader`. It gives you one **record** after another: "at 33.92 seconds, field number 255 became `EJECTING`." Our practice match has more than 400,000 of these. Before you write any code, think about what you will want to ask.

"What was the state of the intake at 34.2 seconds?" There may be no record at 34.2 seconds. AdvantageKit only writes a value when it **changes**, to keep the file small. So the answer is the last change **before** 34.2.

Think of a wall calendar on which somebody has written: Monday, "I am in Boston." Thursday, "I am in Denver." Where was she on Wednesday? You go to Wednesday, find nothing, and go **back** until you find a line. Boston.

### New Java: a map that keeps itself sorted

A **`TreeMap`** is a `Map` whose keys are always in order: numbers from small to large, and texts by the alphabet. That gives it a few abilities that a `HashMap` cannot have:

```java
TreeMap<Double, String> state = new TreeMap<>();
state.put(4.0, "EJECTING");
state.put(2.0, "HOLDING");     // it does not matter that this comes later

state.floorEntry(3.5);         // the last one at or before 3.5: 2.0 -> "HOLDING"
state.floorEntry(1.0);         // null: there is nothing before 1.0
```

`floorEntry` is "go back until you find a line." It returns a **`Map.Entry`**, a pair of a key and its value, with the methods `getKey()` and `getValue()`.

With this, a whole log is a map of maps. The outer one goes from a field's **name** to its history. The history goes from a **time** to a value:

```java
Map<String, TreeMap<Double, Value>>
```

Read it from the inside out: "for every name, a sorted list of moments, each with a value."

### `LogFile`

A new package: create the folder `src/main/java/frc/robot/logtools`. `LogFile.java`:

```java
package frc.robot.logtools;

import edu.wpi.first.util.datalog.DataLogReader;
import edu.wpi.first.util.datalog.DataLogRecord;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/** One log, read into memory: every field, and every change of its value (Section 38.5). For laptops, not for the robot. */
public final class LogFile {
    /** A field's value. Numbers of every kind are in numbers, and texts are in words. The other one is empty. */
    record Value(double[] numbers, List<String> words) {
        static final Value NOTHING = new Value(new double[0], List.of());

        static Value of(double... numbers) {
            return new Value(numbers, List.of());
        }

        static Value of(String... words) {
            return new Value(new double[0], List.of(words));
        }
    }

    // A field's name -> its history. A history: a time in seconds -> the value from then on.
    private final Map<String, TreeMap<Double, Value>> fields = new TreeMap<>();

    /** Read a whole .wpilog file. */
    public static LogFile read(String path) throws IOException {
        // Copy it all into memory first. new DataLogReader(path) would keep the file busy, and Windows could not delete it.
        DataLogReader reader = new DataLogReader(ByteBuffer.wrap(Files.readAllBytes(Path.of(path))));
        if (!reader.isValid()) {
            throw new IOException("Not a log file: " + path);
        }

        LogFile log = new LogFile();
        // To save space, a log gives every field a number, and then uses only the number. These two are our phone book.
        Map<Integer, String> names = new HashMap<>();
        Map<Integer, String> types = new HashMap<>();
        for (DataLogRecord record : reader) {
            if (record.isStart()) {
                names.put(record.getStartData().entry, record.getStartData().name.substring(1));   // without the first slash
                types.put(record.getStartData().entry, record.getStartData().type);
            } else if (!record.isControl()) {
                int number = record.getEntry();
                log.put(names.get(number), record.getTimestamp() / 1e6, decode(types.get(number), record));
            }
        }
        return log;
    }

    /** Write down one change. For read(), and for tests, which build a log without a file. */
    void put(String name, double seconds, Value value) {
        fields.computeIfAbsent(name, newName -> new TreeMap<>()).put(seconds, value);
    }

    /** Every field whose name starts like this, in alphabetical order. */
    List<String> namesUnder(String start) {
        return fields.keySet().stream().filter(name -> name.startsWith(start)).toList();
    }

    /** Every change of one field, in order. Empty if this log has no such field. */
    TreeMap<Double, Value> history(String name) {
        return fields.getOrDefault(name, new TreeMap<>());
    }

    /** What a field was at this moment: its last change before then, or right then. */
    Value at(String name, double seconds) {
        Map.Entry<Double, Value> lastChange = history(name).floorEntry(seconds);
        return lastChange == null ? Value.NOTHING : lastChange.getValue();
    }

    /** The same, for a field that is one number, or true (1) or false (0). NaN if we do not know. */
    double numberAt(String name, double seconds) {
        double[] numbers = at(name, seconds).numbers();
        return numbers.length == 0 ? Double.NaN : numbers[0];
    }

    /** Was this field true at this moment? If we do not know, no. */
    boolean isTrueAt(String name, double seconds) {
        return numberAt(name, seconds) == 1.0;
    }

    private static Value decode(String type, DataLogRecord record) {
        return switch (type) {
            case "boolean" -> Value.of(record.getBoolean() ? 1.0 : 0.0);
            case "int64" -> Value.of(record.getInteger());
            case "float" -> Value.of(record.getFloat());
            case "double" -> Value.of(record.getDouble());
            case "double[]" -> Value.of(record.getDoubleArray());
            case "string" -> Value.of(record.getString());
            case "string[]" -> Value.of(record.getStringArray());
            default -> type.startsWith("struct:") && record.getSize() % Double.BYTES == 0
                ? Value.of(doublesIn(record.getRaw()))
                : Value.of(Arrays.toString(record.getRaw()));   // no idea what it means, but we can still compare it
        };
    }

    /** Poses, speeds, and swerve states are nothing but doubles, one after another. */
    private static double[] doublesIn(byte[] bytes) {
        double[] numbers = new double[bytes.length / Double.BYTES];
        ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN).asDoubleBuffer().get(numbers);
        return numbers;
    }
}
```

Take it in pieces:

- **`Value`** is a record (Section 26.4) that can hold anything that we log. A `boolean` becomes 1 or 0. A number is an array with one element. A pose is an array with three. Texts go into `words`. So there is only one kind of value to compare later.
- **`read`** first copies the whole file into memory. `DataLogReader` can also open a file by its name, but then Windows lets nobody delete that file while our program is running, and a test in Section 38.9 will want to. Then it goes through all records. A **start** record introduces a field: "from now on, number 255 means `/RealOutputs/Intake/State`, and it is a `string`." We keep those introductions in two maps, `names` and `types`. All others are data, and `put` files them away.
- **`computeIfAbsent`** in `put` is one more helper of `Map`: "give me the history with this name, and if there is none, make an empty one first."
- **`at`** is the calendar. `numberAt` returns `NaN` if the log knows nothing. That is the lesson from Section 37.5: "I do not know" is not zero.
- **`decode`** turns bytes into values. Poses and speeds are saved as a **struct**, which is nothing but several `double`s in a row, so we can read them without knowing what they mean.

> **Why is the package not called `logs`?**
>
> Because ours was, and it cost us a scare. Your `.gitignore` has a line `logs/`, which keeps log files out of Git. It works for **every** folder with that name, at any depth. The program compiled, all tests were green, and Git had silently left out the whole package. The first sign would have been a red check on GitHub. When you make a new folder, look for it in `git status`.

`put` has no `public`. Nobody outside of this package may write into a log. But your tests will be in the same package, and they will build small logs by hand.

> **Will this go to the robot?**
>
> Yes, because it is in `src/main`. It costs a few kilobytes, and nobody calls it there. The practice match is different. It starts a whole pretend robot, so it stays in `src/test`.

> **Check yourself**
>
> A history has two entries: at 10.0 seconds "EMPTY," and at 12.0 "HOLDING." What do `at(name, 11.99)`, `at(name, 12.0)`, `at(name, 9.0)`, and `at(name, 5000.0)` return?

> **Answer**
>
> "EMPTY," "HOLDING," `Value.NOTHING`, and "HOLDING." The last one is why we can ask for "infinitely late" when we want the final value of a field.

Commit: `Ch38: Read a log in Java`.

---

## 38.6 Did the Log Catch Everything?

In Section 25.9, a replay lied to you. It decided that there was no line, because the line sensors had never been in the log. Section 25.12 gave you a habit for that: record a run, replay it, and compare the outputs, after every change that adds an input.

Did you do it? Since Chapter 25, this book has added swerve modules, a gyro, a camera, an elevator, an arm, an intake, a dashboard full of numbers, and compressed air. We have not checked once. Checking a hundred fields by eye is the kind of job that people promise to do.

A program does not mind. `ReplayCheck.java`, in the same package:

```java
package frc.robot.logtools;

import frc.robot.logtools.LogFile.Value;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.TreeSet;
import org.littletonrobotics.junction.LogFileUtil;

/** Did the replay decide the same as the robot did? Compares every output, in every loop (Section 38.6). */
public final class ReplayCheck {
    private static final String REAL = "RealOutputs/";
    private static final String REPLAY = "ReplayOutputs/";

    // The roboRIO and a laptop do not round alike. Anything smaller than this is rounding.
    private static final double TOLERANCE = 1e-6;

    // Outputs that are allowed to differ: how long things took, what was printed, and what only the simulator knows.
    private static final List<String> IGNORED =
        List.of("Logger/", "LoggedRobot/", "Console", "PretendRobot/", "PretendGame/");

    /** One output that was not the same: its name, and when it went wrong for the first time. */
    record Difference(String output, double firstSeconds) {}

    private ReplayCheck() {}

    /** @param args the log that was replayed. Its replay is next to it, with "_replay" in its name */
    public static void main(String[] args) throws IOException {
        String path = LogFileUtil.addPathSuffix(args[0], "_replay");
        LogFile log = LogFile.read(path);
        List<Difference> differences = compare(log);

        System.out.println("Replay check: " + path);
        System.out.println("Outputs compared: " + comparedOutputs(log).size());
        System.out.println("Different: " + differences.size());
        for (Difference difference : differences) {
            System.out.println(String.format("  from %7.2f s  %s", difference.firstSeconds(), difference.output()));
        }
        List<String> added = log.namesUnder(REPLAY).stream()
            .map(name -> name.substring(REPLAY.length()))
            .filter(name -> log.history(REAL + name).isEmpty() && !isIgnored(name))
            .toList();
        System.out.println("Only in the replay: " + (added.isEmpty() ? "none" : String.join(", ", added)));
    }

    /** Every output that the replay got wrong. The one that went wrong first is at the top. */
    static List<Difference> compare(LogFile log) {
        List<Difference> differences = new ArrayList<>();
        for (String output : comparedOutputs(log)) {
            // Look at every moment when either of the two changed.
            TreeSet<Double> moments = new TreeSet<>(log.history(REAL + output).keySet());
            moments.addAll(log.history(REPLAY + output).keySet());
            for (double seconds : moments) {
                if (!isSame(log.at(REAL + output, seconds), log.at(REPLAY + output, seconds))) {
                    differences.add(new Difference(output, seconds));
                    break;   // the first time is all we want to know
                }
            }
        }
        differences.sort(Comparator.comparing(Difference::firstSeconds));
        return differences;
    }

    private static List<String> comparedOutputs(LogFile log) {
        return log.namesUnder(REAL).stream()
            .map(name -> name.substring(REAL.length()))
            .filter(name -> !isIgnored(name))
            .toList();
    }

    private static boolean isIgnored(String output) {
        return IGNORED.stream().anyMatch(output::startsWith);
    }

    static boolean isSame(Value real, Value replay) {
        if (!real.words().equals(replay.words()) || real.numbers().length != replay.numbers().length) {
            return false;
        }
        for (int i = 0; i < real.numbers().length; i++) {
            double one = real.numbers()[i];
            double other = replay.numbers()[i];
            boolean bothUnknown = Double.isNaN(one) && Double.isNaN(other);
            if (!bothUnknown && !(Math.abs(one - other) <= TOLERANCE)) {
                return false;
            }
        }
        return true;
    }
}
```

A replayed log has every output twice: what the robot decided, under `RealOutputs`, and what the replay decided, under `ReplayOutputs`. For every output, `compare` looks at each moment when one of the two changed, and asks both histories: what were you then?

Three details:

- **`TreeSet`** is to `TreeMap` what a guest list is to a phone book: only the keys, sorted, and each of them once.
- **`IGNORED`.** Some outputs must differ. How long a loop took is one of them, because your laptop is not the robot. Others start with `Pretend`: in a replay, the simulator's world does not exist. **Every line in this list is a hole in the check.** So it is short, and each line needs a reason.
- **The order.** Differences are sorted by the time when they began. You know why from Section 25.9: the first difference is the cause, and all others may be consequences.

The Gradle task, at the end of `build.gradle`:

```groovy
task(replayCheck, type: JavaExec) {
    dependsOn replay
    mainClass = "frc.robot.logtools.ReplayCheck"
    classpath = sourceSets.main.runtimeClasspath
    args logPath
}
```

`dependsOn replay` means that Gradle replays the log first. And `args` arrives in `main(String[] args)`. You have written that line since Chapter 4, and now somebody finally uses it.

```bash
./gradlew replayCheck
```

```text
Outputs compared: 125
Different: 0
Only in the replay: none
```

A hundred and twenty-five outputs, over 150 seconds of match, and not one of them is different in any loop. Every IO layer that you have written since Chapter 28 has done its job. That is worth a moment of pride.

### Now make it lie

Zero is only a good answer if the check **can** say something else. So break the rule on purpose. In Chapter 36, `AutoRoutines` asks a `Timer` whether there is time for one more trip. `Timer` gets its time from AdvantageKit's clock, which is in the log. Somebody who does not know that could use the raw clock of the roboRIO. For a moment, be that person. In `AutoRoutines`, replace the field `clock`:

```java
    private double startSeconds = 0.0;
```

In `firstPieceThen`, remember when it started:

```java
        Command routine = Commands.runOnce(() -> startSeconds = Timer.getFPGATimestamp()).andThen(new PathPlannerAuto("First Piece"));
```

And in `hasTimeForATrip`:

```java
        return PracticeGame.AUTO_SECONDS - (Timer.getFPGATimestamp() - startSeconds) >= TRIP_SECONDS;
```

It compiles. The robot plays exactly as before, and scores two. No test turns red. Now play a match, and check it:

```bash
./gradlew practiceMatch
./gradlew replayCheck
```

```text
Outputs compared: 125
Different: 24
  from   13.42 s  PathPlanner/ActivePath
  from   13.44 s  Auto/LastStep
  from   13.44 s  CommandStarts/SequentialCommandGroup
  from   13.44 s  Commands/SequentialCommandGroup
  from   13.44 s  Drive/BackLeft/RequestedMetersPerSecond
  ...
```

Look at the top line, and only at the top line. (Your times may be a hundredth or two away from ours, because not every match starts its clock at quite the same instant.) At 13.42 seconds, about 11 seconds into autonomous, the replay follows a **path** that the robot never drove. Who decides whether there is another path? `hasTimeForATrip`. The replay runs through a whole match in a few seconds. On the laptop's clock, hardly any time has passed, so of course there is time for one more trip.

The other 23 lines are consequences. The replayed robot asks for different wheel speeds, a different goal for the arm, and so on, because it believes that it is fetching a third piece.

This bug would have been silent. The robot is fine. Only your replay is wrong, and you would find out in the fifteen minutes when you need it.

**Undo all three changes**, and run both commands again, until it says 0.

> **Two ways to get the time**
>
> `Timer.getTimestamp()`, and a `Timer` object, ask AdvantageKit's clock: the same time for the whole loop, and in the log. `Timer.getFPGATimestamp()` asks the hardware. In robot code that you want to replay, the second one is always wrong.

> **What the check cannot see**
>
> It compares your code with itself. If the elevator's goal is wrong on the robot, it is just as wrong in the replay, and the check is happy. "The same" does not mean "right." For "right," you have your other tests.

Commit: `Ch38: Check a replay against the robot`.

---

## 38.7 One Page per Match

Now the report. You know the questions from Section 38.1, and `LogFile` can answer all of them. `MatchReport.java`:

```java
package frc.robot.logtools;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/** What happened in this match? One page, from one log (Section 38.7). For laptops, not for the robot. */
public final class MatchReport {
    // A loop has 20 ms. One that takes longer makes the next one late.
    private static final double LOOP_MILLISECONDS = 20.0;
    private static final double SECONDS_PER_HOUR = 3600.0;

    /** One loop of the robot program: when it began, and how long until the next one. */
    record Loop(double seconds, double length) {}

    private final LogFile log;
    private final List<Loop> enabledLoops;
    // Where the outputs are. A replayed log has them twice, and then we want the new ones.
    private final String outputs;

    MatchReport(LogFile log) {
        this.log = log;
        enabledLoops = findEnabledLoops(log);
        outputs = log.namesUnder("ReplayOutputs/").isEmpty() ? "RealOutputs/" : "ReplayOutputs/";
    }

    /** @param args the log to read */
    public static void main(String[] args) throws IOException {
        System.out.println("Match report: " + args[0]);
        new MatchReport(LogFile.read(args[0])).print();
    }

    private void print() {
        line("Code: %s, %s", metadata("GitSHA"), metadata("GitDirty"));
        line("Enabled: %.1f s in autonomous, %.1f s in teleop", secondsEnabled(true), secondsEnabled(false));
        printBattery();
        printLateLoops();

        line("");
        line("Alerts while enabled");
        alertSeconds().forEach((alert, seconds) -> line("  %6.1f s  %s", seconds, alert));

        line("");
        line("Commands started");
        commandStarts().forEach((command, count) -> line("  %4d x  %s", count, command));

        line("");
        line("Marks");
        log.history(outputs + "Match/Marks").forEach(
            (seconds, mark) -> line("  mark %.0f at %.1f s", mark.numbers()[0], seconds));
    }

    /** For how long was each alert showing while the robot was enabled? */
    Map<String, Double> alertSeconds() {
        Map<String, Double> totals = new TreeMap<>();
        for (Loop loop : enabledLoops) {
            for (String kind : List.of("errors", "warnings")) {
                for (String alert : log.at(outputs + "Alerts/" + kind, loop.seconds()).words()) {
                    totals.merge(alert, loop.length(), Double::sum);
                }
            }
        }
        return totals;
    }

    /** How often did each command start? The robot has counted for us (Section 38.2). */
    Map<String, Integer> commandStarts() {
        String folder = outputs + "CommandStarts/";
        Map<String, Integer> starts = new TreeMap<>();
        for (String name : log.namesUnder(folder)) {
            starts.put(name.substring(folder.length()), (int) log.numberAt(name, Double.POSITIVE_INFINITY));
        }
        return starts;
    }

    /** How long was the robot enabled, in autonomous or outside of it? */
    double secondsEnabled(boolean autonomous) {
        double total = 0.0;
        for (Loop loop : enabledLoops) {
            if (log.isTrueAt("DriverStation/Autonomous", loop.seconds()) == autonomous) {
                total += loop.length();
            }
        }
        return total;
    }

    /** How much charge left the battery, in amp-hours. Zero if nobody has worked out the current (Section 38.8). */
    double ampHours() {
        double total = 0.0;
        for (Loop loop : enabledLoops) {
            double amps = log.numberAt(outputs + "Power/TotalAmps", loop.seconds());
            if (!Double.isNaN(amps)) {
                total += amps * loop.length() / SECONDS_PER_HOUR;
            }
        }
        return total;
    }

    private void printBattery() {
        double lowest = Double.POSITIVE_INFINITY;
        double when = 0.0;
        for (Loop loop : enabledLoops) {
            double volts = log.numberAt("RoboRio/BatteryVolts", loop.seconds());
            if (volts < lowest) {
                lowest = volts;
                when = loop.seconds();
            }
        }
        line("Battery: lowest %.2f V, at %.1f s. Used %.2f Ah", lowest, when, ampHours());
    }

    private void printLateLoops() {
        int late = 0;
        double slowest = 0.0;
        for (Loop loop : enabledLoops) {
            // From the robot, never from the replay: how fast the laptop was is nobody's business here.
            double milliseconds = log.numberAt("RealOutputs/LoggedRobot/FullCycleMS", loop.seconds());
            if (milliseconds > LOOP_MILLISECONDS) {
                late++;
            }
            slowest = Math.max(slowest, milliseconds);
        }
        line("Late loops: %d of %d. The slowest took %.1f ms", late, enabledLoops.size(), slowest);
    }

    private String metadata(String name) {
        List<String> words = log.at("RealMetadata/" + name, Double.POSITIVE_INFINITY).words();
        return words.isEmpty() ? "unknown" : words.get(0);
    }

    private static List<Loop> findEnabledLoops(LogFile log) {
        List<Double> starts = new ArrayList<>(log.history("Timestamp").keySet());
        List<Loop> loops = new ArrayList<>();
        for (int i = 0; i < starts.size() - 1; i++) {
            if (log.isTrueAt("DriverStation/Enabled", starts.get(i))) {
                loops.add(new Loop(starts.get(i), starts.get(i + 1) - starts.get(i)));
            }
        }
        return loops;
    }

    private static void line(String text, Object... values) {
        System.out.println(String.format(text, values));
    }
}
```

- **`enabledLoops`** is the heart of it. A log starts when the robot is switched on, and that may be ten minutes before the match. A warning in the queue is normal. A warning **in the match** is not. So the report first finds all loops in which the robot was enabled, and then looks only at those.
- **`alertSeconds`** goes through these loops and adds up time in a map: `totals.merge(alert, loop.length(), Double::sum)`. It is the counting line from Section 38.2, with seconds instead of ones.
- **`printLateLoops`** counts the loops that took more than their 20 milliseconds.
- **`outputs`** is for a log that has been replayed. Then there are two sets of outputs, and we take the newer one. You will see why in Section 38.8.
- **`String.format`** builds the lines of the table: `%6.1f` is "a number with one digit after the point, in a column six wide."

One more task in `build.gradle`:

```groovy
task(matchReport, type: JavaExec) {
    mainClass = "frc.robot.logtools.MatchReport"
    classpath = sourceSets.main.runtimeClasspath
    args logPath
}
```

### Read it like a detective

Play a new match, so that your log fits your code, and ask for its report:

```bash
./gradlew practiceMatch
./gradlew matchReport
```

```text
Match report: ...akit_26-12-29_06-01-05_shop_p7.wpilog
Code: fa31cfdcf7d20860c78c719414e1d82a06f41d27, Uncommitted changes
Enabled: 15.0 s in autonomous, 135.0 s in teleop
Battery: lowest 12.80 V, at 2.2 s. Used 0.00 Ah
Late loops: 0 of 7501. The slowest took 0.0 ms

Alerts while enabled
   150.0 s  Pigeon 2 (CAN 0) is not answering. The heading comes from the wheels.
   131.7 s  Tank below 80.0 psi. Fill it, or look for a leak.
     0.3 s  The elevator does not know its height. Home it before you use it.

Commands started
     1 x  Align To Tag
     2 x  DriveWithSticks
     3 x  Eject
     1 x  First, Left, Right
     2 x  Follow The Intake
     1 x  Go To HIGH
     2 x  Go To STOW
     5 x  Hold Angle
     5 x  Hold Height
     5 x  Keep Or Rest
     1 x  Mark
     1 x  Pick Up
     1 x  Reset Pose
     5 x  SequentialCommandGroup
     1 x  Warm Up Path Following

Marks
  mark 1 at 41.4 s
```

"The eject button is broken." Is it?

`Eject` started **three times**. The operator pressed three times, the controller sent it three times, and the command ran three times. The button is the one part of this story that works. That was the swapped controller from Section 38.1, saved in ten seconds.

So what else is on this page? The robot was enabled for 150 seconds, and for **131.7** of them, it said: "Tank below 80.0 psi. Fill it, or look for a leak." It said so on the dashboard, during the match, when nobody was looking.

Now open AdvantageScope, and go to the mark, at 41.4 seconds. Look a few seconds to the left. Put `Pneumatics` > `TankPsi` on a line graph, `Pneumatics` > `CompressorOn` and `RealOutputs` > `Intake` > `State` into the discrete fields:

| Time in the log | What you see |
|---|---|
| 18.2 s | Teleop begins, with 107 psi in the tank |
| about 20 s | The compressor starts. It will never stop again |
| 21.6 s | Below 80 psi: the warning comes on |
| 33.9 s | The first `EJECTING`. The tank has 26 psi, and the jaw's spring needs 30 |
| 36.4 s, 38.9 s | Two more tries, with even less |
| Until the end | The tank settles at about 13 psi, with the compressor running all the time |

The jaw never opened, so the rollers pushed the piece against a closed jaw. A compressor that never stops, and a pressure that goes down anyway: that is a leak. The table in Section 37.10 says so as well.

Vent, glasses, soapy water. Nobody touches the controller.

> **A report asks. It does not judge.**
>
> The page did not say "leak." It gave you two facts, "three times" and "131.7 seconds," and a time to start looking. The rest was you. That is what a good tool does: it brings you to the right second of the right field, fast.

### The other lines

- **The Pigeon** has been silent for the whole match. In our simulator there is no pretend Pigeon, so this line is always there. On a real robot, it would be the top story.
- **The elevator** did not know its height for 0.3 seconds. That is the homing at the start of autonomous (Section 35.6), just as we want it.
- **"Align To Tag," 1 x**, but if you look for `Commands/Align To Tag` in the log, it never shows `true`. The robot was already in the right place. The command started, saw that there was nothing to do, and ended, all in one loop. Without the counter, you would think that the driver had never pressed X.
- **`SequentialCommandGroup`, 5 x.** PathPlanner wraps the commands on our event markers in groups of its own, and gives them no name. We know what is in them from `Auto/LastStep`.
- **The battery** never went below 12.80 volts, and no loop was late. Do not believe either. The simulator's battery is always full, and in this match we stopped the clock during every loop. These two lines are for the real robot.
- **"Uncommitted changes"** is a warning to yourself. A replay is only as good as the code you replay with, and nobody can go back to code that was never committed. More about that in Section 38.10.
- **"Used 0.00 Ah."** This is a question that our log cannot answer. Yet.

Commit: `Ch38: One page per match`.

---

## 38.8 A New Question for an Old Match

"Why is the battery always empty at the end?"

It is a good question, and it comes after the match. Nothing in the log answers it. But the log does have the current and the volts of every motor, as **inputs**. So the answer is in there. Nobody has worked it out yet.

### What a motor takes, and what the battery gives

Your inputs have a field `currentAmps` for every motor. Add them all up, and you have what the battery gives, right?

No, and the mistake is big. Those are **stator** amps: the current in the coils of the motor. It makes the torque, and the heat. The current that leaves the battery is a different one, the **supply** current.

The motor controller sits between the two, and it works like a gearbox. A gearbox trades speed for torque, and the power stays the same. A motor controller trades volts for amps, and the power stays the same. Take a drive motor that has just started to push:

- In the coils: 80 amps. The controller gives the motor only 3 volts, because it turns slowly. That is 80 × 3 = **240 watts**.
- At the battery: also 240 watts, but at 12 volts. 240 ÷ 12 = **20 amps**.

So the battery pays 20 amps for 80 amps of push. At full speed with 12 volts on the motor, the two would be the same. As a formula:

**supply amps = stator amps × motor volts ÷ battery volts**

> **Why does it matter?**
>
> The **stator** current tells you about the motor: torque, heat, wheels that slip. The **supply** current tells you about the battery, the breakers, and brownouts. Phoenix 6 has a limit for each, and Chapter 39 will choose them. We leave out the losses in the controller, which are small.

In `util`, `BatteryMath.java`:

```java
package frc.robot.util;

/** From what a motor feels to what the battery pays (Section 38.8). */
public final class BatteryMath {
    // Below this, the reading is missing, not low.
    private static final double LOWEST_BELIEVABLE_VOLTS = 1.0;

    private BatteryMath() {}

    /**
     * A motor controller trades volts for amps, like a gearbox trades speed for torque. The power stays the same.
     *
     * @param statorAmps the current in the motor's coils. Negative while the motor brakes
     * @param appliedVolts what the controller gives the motor, in either direction
     * @param batteryVolts what the battery has right now
     * @return the current that leaves the battery, or 0 if we do not know the battery's volts
     */
    public static double supplyAmps(double statorAmps, double appliedVolts, double batteryVolts) {
        if (batteryVolts < LOWEST_BELIEVABLE_VOLTS) {
            return 0.0;
        }
        return statorAmps * Math.abs(appliedVolts) / batteryVolts;
    }
}
```

`Math.abs` is there because the motor's volts are negative when it runs backward, and the battery pays for that, too. A negative stator current means that the motor is braking and gives something back. We keep that sign.

Now every subsystem gets a method that says what it takes. For a module, in `Module.java` (with an import of `frc.robot.util.BatteryMath`):

```java
    /** What this module's two motors take from the battery right now (Section 38.8). */
    public double getSupplyAmps(double batteryVolts) {
        return BatteryMath.supplyAmps(inputs.driveCurrentAmps, inputs.driveAppliedVolts, batteryVolts)
            + BatteryMath.supplyAmps(inputs.steerCurrentAmps, inputs.steerAppliedVolts, batteryVolts);
    }
```

`Drive.java` adds up its four modules:

```java
    /** What all eight motors take from the battery right now (Section 38.8). */
    public double getSupplyAmps(double batteryVolts) {
        double total = 0.0;
        for (Module module : modules) {
            total += module.getSupplyAmps(batteryVolts);
        }
        return total;
    }
```

`PositionMotor.java` does it for the elevator and the arm (with the same import):

```java
    /** What it takes from the battery right now (Section 38.8). */
    public double getSupplyAmps(double batteryVolts) {
        return BatteryMath.supplyAmps(inputs.currentAmps, inputs.appliedVolts, batteryVolts);
    }
```

`Elevator.java` and `Arm.java` pass the question on. Here is the elevator's, and the arm's is the same with another word in the comment:

```java
    /** What the elevator takes from the battery right now (Section 38.8). */
    public double getSupplyAmps(double batteryVolts) {
        return motor.getSupplyAmps(batteryVolts);
    }
```

`Intake.java`, again with the import:

```java
    /** What the rollers take from the battery right now (Section 38.8). */
    public double getSupplyAmps(double batteryVolts) {
        return BatteryMath.supplyAmps(inputs.currentAmps, inputs.appliedVolts, batteryVolts);
    }
```

And `Pneumatics.java`. The compressor has no motor controller of ours, and the hub measures its current for us:

```java
    /** What the compressor takes from the battery right now. The hub measures it for us (Section 38.8). */
    public double getSupplyAmps() {
        return inputs.compressorAmps;
    }
```

`RobotContainer` knows them all, so it writes the bill, once per loop:

```java
    /** Once per loop: what belongs to no single subsystem. */
    public void log() {
        superstructure.log();
        logPower();
    }

    /** Who takes how much from the battery (Section 38.8). */
    private void logPower() {
        double batteryVolts = roboRio.getBatteryVolts();
        double driveAmps = drive.getSupplyAmps(batteryVolts);
        double elevatorAmps = elevator.getSupplyAmps(batteryVolts);
        double armAmps = arm.getSupplyAmps(batteryVolts);
        double intakeAmps = intake.getSupplyAmps(batteryVolts);
        double compressorAmps = pneumatics.getSupplyAmps();
        Logger.recordOutput("Power/DriveAmps", driveAmps);
        Logger.recordOutput("Power/ElevatorAmps", elevatorAmps);
        Logger.recordOutput("Power/ArmAmps", armAmps);
        Logger.recordOutput("Power/IntakeAmps", intakeAmps);
        Logger.recordOutput("Power/CompressorAmps", compressorAmps);
        Logger.recordOutput("Power/TotalAmps", driveAmps + elevatorAmps + armAmps + intakeAmps + compressorAmps);
    }
```

### Ask the match that is already over

Now, the good part. Do **not** play a new match. Your newest log is from Section 38.7, from before you had the idea. Replay it with today's code:

```bash
./gradlew replayCheck
```

```text
Outputs compared: 125
Different: 0
Only in the replay: Power/ArmAmps, Power/CompressorAmps, Power/DriveAmps, Power/ElevatorAmps, Power/IntakeAmps, Power/TotalAmps
```

Nothing that the robot decided has changed, and there are six new fields for a match that is over. That is what replay is really for. The new numbers are as good as if the robot had logged them on the field, because they come from the same inputs.

This time, we want the report of the **replay**. Use the name of your own file:

```bash
./gradlew matchReport "-Plog=logs/akit_26-12-29_06-01-05_shop_p7_replay.wpilog"
```

```text
Battery: lowest 12.80 V, at 2.2 s. Used 0.60 Ah
```

An **amp-hour** (Ah) is one amp for one hour. An FRC battery has 18 of them printed on its side. A match in our simulator takes 0.6. Look at the six fields in AdvantageScope, and you can see who took them:

| | Highest | Over the whole match |
|---|---|---|
| Compressor | 8 A | **0.30 Ah** |
| Drivetrain | 303 A | **0.29 Ah** |
| Elevator | 6 A | 0.01 Ah |
| Arm | 4 A | less than 0.01 Ah |
| Rollers | 63 A | less than 0.01 Ah |

Half of the battery's work in this match went into a **leak**. Eight amps look like nothing next to 303. But the drivetrain needs its 303 amps only for an instant, and the compressor never stopped. For a brownout, the highest number counts. For an empty battery, the sum over time counts. Those are two different questions, and people mix them up all the time.

> **These are the simulator's numbers**
>
> Do not plan a real robot with them. Our pretend motors have no current limits, there is no friction from a carpet, the drivetrain still has the Mini Swerve's numbers, and the pretend compressor always takes 8 amps. A real match takes several times as much. On a real robot, Section 38.10 compares this sum with one that is measured.

> **Is that in the bubble?**
>
> Section 25.9 said that a replay cannot change what the robot **did**. We have not tried to. The current is a fact from the match, and we only worked out something new from it. But if you change a **gain** and replay, the replay shows what the code would have asked for, and never how the robot would have moved.

Build. Still **111 tests**. Commit: `Ch38: Who takes how much from the battery`.

---

## 38.9 Tests: Eleven More

The tools check the robot. Who checks the tools? A report with a mistake in it is worse than no report, because people believe it.

### Battery math

`BatteryMathTest.java`, in `src/test/java/frc/robot/util`:

```java
package frc.robot.util;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

/** The hand math from Section 38.8. No robot, no HAL. */
class BatteryMathTest {
    @Test
    void theBatteryPaysForThePowerNotForTheAmps() {
        assertEquals(20.0, BatteryMath.supplyAmps(80.0, 3.0, 12.0), 1e-9);     // slow and strong
        assertEquals(20.0, BatteryMath.supplyAmps(80.0, -3.0, 12.0), 1e-9);    // the same, backward
        assertEquals(80.0, BatteryMath.supplyAmps(80.0, 12.0, 12.0), 1e-9);    // full volts: nothing to trade
    }

    @Test
    void aMissingBatteryReadingIsNotAnEndlessCurrent() {
        assertEquals(0.0, BatteryMath.supplyAmps(80.0, 3.0, 0.0), 1e-9);
    }
}
```

The first test is the calculation from Section 38.8, once more backward, and once at full volts. The second asks about a battery that we know nothing about. Without the check in `supplyAmps`, dividing by zero would give `Infinity`, and one such number ruins a sum forever.

### Logs written by hand

To test the report, we could use a real log. But then we would have to **know** what is in it. It is easier to write a tiny one. `MatchReportTest.java`, in a new folder `src/test/java/frc/robot/logtools`:

```java
package frc.robot.logtools;

import static org.junit.jupiter.api.Assertions.assertEquals;

import frc.robot.logtools.LogFile.Value;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** A match of ten seconds, one loop per second, written by hand (Section 38.9). */
class MatchReportTest {
    private static final Value TRUE = Value.of(1.0);
    private static final Value FALSE = Value.of(0.0);

    private final LogFile log = new LogFile();

    @BeforeEach
    void setUp() {
        for (int second = 0; second <= 10; second++) {
            log.put("Timestamp", second, Value.of(second * 1e6));
        }
        // Two seconds of waiting, three of autonomous, four of teleop, and one of waiting.
        log.put("DriverStation/Enabled", 0.0, FALSE);
        log.put("DriverStation/Autonomous", 0.0, TRUE);
        log.put("DriverStation/Enabled", 2.0, TRUE);
        log.put("DriverStation/Autonomous", 5.0, FALSE);
        log.put("DriverStation/Enabled", 9.0, FALSE);
    }

    @Test
    void autonomousAndTeleopAreCountedApart() {
        MatchReport report = new MatchReport(log);

        assertEquals(3.0, report.secondsEnabled(true), 1e-9);
        assertEquals(4.0, report.secondsEnabled(false), 1e-9);
    }

    @Test
    void anAlertCountsOnlyWhileTheRobotIsEnabled() {
        log.put("RealOutputs/Alerts/warnings", 0.0, Value.of("Tank low"));
        log.put("RealOutputs/Alerts/warnings", 4.0, Value.of("Tank low", "Camera silent"));
        log.put("RealOutputs/Alerts/warnings", 6.0, Value.of(new String[0]));

        assertEquals(Map.of("Tank low", 4.0, "Camera silent", 2.0), new MatchReport(log).alertSeconds());
    }

    @Test
    void theLastCountOfEachCommandIsTheAnswer() {
        log.put("RealOutputs/CommandStarts/Eject", 6.0, Value.of(1.0));
        log.put("RealOutputs/CommandStarts/Eject", 8.0, Value.of(2.0));

        assertEquals(Map.of("Eject", 2), new MatchReport(log).commandStarts());
    }

    @Test
    void aReplayedLogUsesTheNewOutputs() {
        log.put("ReplayOutputs/Power/TotalAmps", 0.0, Value.of(36.0));

        // 36 amps for seven seconds: 252 amp-seconds, and an hour has 3600 seconds.
        assertEquals(0.07, new MatchReport(log).ampHours(), 1e-9);
    }
}
```

A match of ten seconds, with one loop per second. You can check every number in your head: "Tank low" was on from the start, but the robot was only enabled from second 2, and the alert was gone at second 6. Four seconds.

`ReplayCheckTest.java`, next to it:

```java
package frc.robot.logtools;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import frc.robot.logtools.LogFile.Value;
import frc.robot.logtools.ReplayCheck.Difference;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Does the check see what it should, and only that? The logs are written by hand (Section 38.9). */
class ReplayCheckTest {
    private final LogFile log = new LogFile();

    @Test
    void theFirstOutputThatWentWrongIsOnTop() {
        both("Arm/Goal", 1.0, Value.of(10.0), Value.of(10.0));
        both("Arm/Goal", 3.0, Value.of(20.0), Value.of(25.0));
        both("Intake/State", 2.0, Value.of("EMPTY"), Value.of("HOLDING"));

        assertEquals(
            List.of(new Difference("Intake/State", 2.0), new Difference("Arm/Goal", 3.0)),
            ReplayCheck.compare(log));
    }

    @Test
    void aChangeThatComesOneLoopLateIsADifference() {
        both("Intake/State", 1.0, Value.of("EMPTY"), Value.of("EMPTY"));
        log.put("RealOutputs/Intake/State", 2.00, Value.of("HOLDING"));
        log.put("ReplayOutputs/Intake/State", 2.02, Value.of("HOLDING"));

        assertEquals(List.of(new Difference("Intake/State", 2.0)), ReplayCheck.compare(log));
    }

    @Test
    void timingAndTheSimulatorsSecretsDoNotCount() {
        both("LoggedRobot/FullCycleMS", 1.0, Value.of(4.0), Value.of(1.0));
        log.put("RealOutputs/PretendGame/Score", 1.0, Value.of(2.0));

        assertEquals(List.of(), ReplayCheck.compare(log));
    }

    @Test
    void roundingIsForgivenAndNaNIsLikeNaN() {
        assertTrue(ReplayCheck.isSame(Value.of(1.0), Value.of(1.0 + 1e-9)));
        assertTrue(ReplayCheck.isSame(Value.of(Double.NaN), Value.of(Double.NaN)));
        assertFalse(ReplayCheck.isSame(Value.of(Double.NaN), Value.of(1.0)));
        assertFalse(ReplayCheck.isSame(Value.of(1.0), Value.of(1.0, 2.0)));
        assertFalse(ReplayCheck.isSame(Value.of(1.0), Value.NOTHING));
    }

    private void both(String output, double seconds, Value real, Value replay) {
        log.put("RealOutputs/" + output, seconds, real);
        log.put("ReplayOutputs/" + output, seconds, replay);
    }
}
```

- **`aChangeThatComesOneLoopLateIsADifference`** is the strictest of them. Both sides end up with the same value, and yet the check has to complain, because "one loop later" is a different decision.
- **`roundingIsForgivenAndNaNIsLikeNaN`** has to treat `NaN` by hand. You know from Section 37.5 that `NaN` is not equal to itself. Without that line, a missing pressure sensor would look like a broken replay.

### The big one

In Section 38.6, you broke the replay, and **no test turned red**. That is a hole, and you know how to close a hole. The last test plays the whole match, replays it, and wants to see no difference. `ReplayTest.java`:

```java
package frc.robot.logtools;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** Plays a whole match, replays its log, and wants every decision to be the same (Section 38.9). */
class ReplayTest {
    // The event's name becomes a part of the file's name, and that is how we find it again.
    private static final String EVENT = "replaytest";

    @TempDir
    Path scratch;

    @Test
    void aReplayedMatchMakesTheSameDecisions() throws IOException, InterruptedException {
        runInItsOwnProgram(new ProcessBuilder(), "frc.robot.PracticeMatch", EVENT);
        Path log = ourLogs().get(0);

        ProcessBuilder replay = new ProcessBuilder();
        replay.environment().put("AKIT_LOG_PATH", log.toString());
        runInItsOwnProgram(replay, "frc.robot.Main");

        LogFile replayed = LogFile.read(log.toString().replace(".wpilog", "_replay.wpilog"));
        assertFalse(replayed.history("ReplayOutputs/Drive/Pose").isEmpty(), "nothing was replayed at all");
        assertEquals(List.of(), ReplayCheck.compare(replayed));
    }

    @AfterEach
    void tearDown() throws IOException {
        for (Path log : ourLogs()) {
            Files.delete(log);
        }
    }

    /** One program can be only one robot, so each robot gets a program of its own. */
    private void runInItsOwnProgram(ProcessBuilder builder, String mainClass, String... args)
            throws IOException, InterruptedException {
        List<String> command = new ArrayList<>(List.of(
            Path.of(System.getProperty("java.home"), "bin", "java").toString(),
            "-Djava.library.path=" + System.getProperty("java.library.path"),
            "-Djava.io.tmpdir=" + scratch,   // or AdvantageScope would open the replay
            "-cp", System.getProperty("java.class.path"),
            mainClass));
        command.addAll(List.of(args));
        Path console = scratch.resolve("console.txt");

        int exitCode = builder.command(command)
            .redirectErrorStream(true)
            .redirectOutput(console.toFile())
            .start()
            .waitFor();

        assertEquals(0, exitCode, () -> readOrExplain(console));
    }

    private static String readOrExplain(Path file) {
        try {
            return Files.readString(file);
        } catch (IOException e) {
            return "No console output: " + e;
        }
    }

    private static List<Path> ourLogs() throws IOException {
        try (Stream<Path> files = Files.list(Path.of("logs"))) {
            return files.filter(file -> file.getFileName().toString().contains("_" + EVENT + "_")).toList();
        }
    }
}
```

There is a problem to solve here. A program can be only one robot. AdvantageKit's `Logger` and WPILib's Driver Station exist once per program, and `SIM_MODE` is decided at the start and never again. So this test does what you did in the terminal: it starts two **other** programs, one after the other, and looks at the files that they leave behind.

- **`ProcessBuilder`** is how Java starts another program. We give it a list of words, the same ones that you would type: `java`, its options, and the class to run. `environment()` is where we pin the note `AKIT_LOG_PATH`.
- **`waitFor`** waits for the end and returns the program's **exit code**: 0 for "all is well," and anything else for trouble. Gradle uses the same number to decide whether your build is green.
- **`@TempDir`** gives the test an empty folder, and deletes it afterward. We keep the console output there. It is only shown if something goes wrong.
- **`assertFalse(..., "nothing was replayed at all")`** protects us from the emptiest kind of success. An empty log has no differences, either.
- The event is called `replaytest`. AdvantageKit puts it into the file name, and that is how the test finds its own two files and deletes them. Your own logs are safe.

It takes ten or twenty seconds. For a test, that is slow. For "every input of the whole robot is in the log," it is cheap. And from now on, CI asks that question on every push, and the habit from Section 25.12 no longer depends on anybody's good memory.

**122 tests, all green.** Commit: `Ch38: Tests for the tools, and a replay on every push`.

### Make them fail

Break each of these, see which test notices, and put it back:

1. In `Jaw`, delete the line `Logger.processInputs("Jaw", inputs);`.
2. In `ReplayCheck`, take `"LoggedRobot/"` out of `IGNORED`.
3. In `LogFile`, write `ceilingEntry` instead of `floorEntry`.
4. In `MatchReport`, forget to divide by `SECONDS_PER_HOUR`.
5. In `BatteryMath`, take away `Math.abs`.
6. In `AutoRoutines`, use the raw clock again, as in Section 38.6.
7. In `RobotContainer`, write `case REPLAY -> new IntakeIOSim(pretendGame);`.
8. In `logCommands()`, write `starts.put(command.getName(), 1)` instead of the `merge`.

Numbers 1, 4, 5, and 6 turn one test red each. For 1 and 6, it is `ReplayTest`, and nobody else. Number 1 is the bug that the whole chapter is about: the robot works, the simulator works, and the log has a hole. Number 2 turns two red. Number 3 turns five red, because the calendar is under everything.

Numbers 7 and 8 turn **none** red, and both are worth thinking about.

Number 7 puts a simulated intake into a replay. It is wrong, but it does no harm today: whatever it says, `processInputs` writes the values from the log over it. The log always wins.

Number 8 is a real bug. Every command shows "1 x," no matter how often it ran. `ReplayTest` says that all is well, because the replay makes **the same** mistake as the robot. That is the limit from Section 38.6, in one line of code. Can you write the test that is missing? It is one of the exercises.

Push, and open a pull request from `match-logs` into `main`. The reviewer checks: every line in `IGNORED` has a reason; `SIM_MODE` still says `SIM` when nobody pins a log; `PracticeMatch` is in `src/test`; no log file is in the commit; and GitHub is green.

---

## 38.10 On the Real Robot

This section has not been tried on a real robot. The tools have seen logs from our simulator, and nothing else. The steps come from the documentation of AdvantageKit and WPILib. Where your robot disagrees with the book, believe the robot.

All rules from Sections 35.13 and 37.10 still hold. For most of this section, though, you only need a robot that somebody else is driving.

### Step 1: Commit, and then deploy

Look at the second line of your report. If it says "Uncommitted changes," then nobody can ever get back the code that played this match.

Make it a rule for the team, starting today: **what drives onto a field is committed.** If you change a number in the queue, commit it in the queue. Chapter 40 turns this into a release process. The rule alone is worth more than any process.

### Step 2: A stick, and a match

A USB stick in the roboRIO, formatted FAT32 (Section 27.11). The date and the match number in the file's name come from the Driver Station, so connect it before you play.

Play a practice match with your drivers, two and a half minutes, as if it counted. Tell them about the mark button. Ask them to press Y at least once.

### Step 3: Get the log, and the report

Disable. Connect to the robot, and use AdvantageScope's **File** > **Download Logs...** to save the log into your project's `logs` folder. Then:

```bash
./gradlew matchReport
```

It takes the newest file in the folder. "Newest" means the date of the **file**, so check the name in the first line of the report.

Read it aloud, to the whole team. For each line, ask: is this normal? The first report of a robot is always full of surprises, and most of them are harmless. Write the normal ones down on the fact sheet. In the next report, look only for what is **not** on that list.

### Step 4: Are the loops on time?

This line meant nothing in the simulator. Now it does. A roboRIO is much slower than your laptop, and all of our code has 20 milliseconds per loop.

| What you see | What it usually means |
|---|---|
| A few late loops at the first enable | Java is loading classes. Section 32.7 warmed up the worst of it |
| A late loop every few seconds | Java is cleaning up its memory. Compare with `RealOutputs` > `LoggedRobot` > `GCTimeMS` |
| Late loops only with a tag in view, or during one command | That code does too much. Look at `UserCodeMS` in those loops |
| Most loops are late | Something waits for a device in every loop. Look for a sensor that is not answering |
| `Logger` > `QueuedCycles` keeps growing | The stick is too slow for the log. Try another one |

### Step 5: Does the replay agree?

On a laptop with **the same commit**:

```bash
./gradlew replayCheck
```

Here is the honest part: we do not know what you will see. The simulator's zero says that your code is ready for it. But the real robot has classes that the simulator never uses: `ModuleIOTalonFX`, `VisionIOLimelight`, `PneumaticsIORevHub`. If one of your classes above the seam reads something behind their back, this is where it shows.

If there are differences, look at the **first** one, as in Section 38.6. A tiny difference that starts early and never grows may be rounding, because the roboRIO and your laptop have different processors. Then you may raise `TOLERANCE`, with a comment that says why. Do not raise it to make a big difference disappear.

### Step 6: Compare the bill with the meter

If your robot has a REV Power Distribution Hub or a CTRE Power Distribution Panel, it measures the total current that leaves the battery. AdvantageKit logs it as `PowerDistribution` > `TotalCurrent`. Put it into the same line graph as `Power/TotalAmps`.

| Compare | Expect |
|---|---|
| Standing still, enabled | The meter shows a few amps more. The roboRIO, the radio, the camera, and the lights are not in our sum |
| Driving hard | The same shape. The peaks do not fit exactly, because the two are not measured at the same instant |
| The meter shows a lot more, all the time | Somebody eats who is not on our list. Look at `ChannelCurrent`, one number per breaker |
| The meter shows 0 | Its CAN ID is not the one that it has from the factory. AdvantageKit's documentation shows how to tell it the right one |

Now you can answer the question "who eats our battery?" with your own numbers. Write the amp-hours of three matches on the fact sheet.

And look at the volts. The lowest value of a match, next to `SystemStats` > `BrownedOut`, tells you how close you were. A roboRIO 1 turns the motors off below 6.3 volts, and a roboRIO 2 below 6.75. What to do about it is a topic for Chapter 39.

### An old log, with old code

Someday, you will want to replay a match from three weeks ago. Your code has changed since then. Paths, gains, and constants are **not** in the log. They are in Git. If you replay with today's code, you will see differences that are only three weeks of work.

The report's second line has the way back. Stand on `main`, with everything committed:

```bash
git switch --detach fa31cfd
./gradlew replayCheck "-Plog=logs/the-match-you-want.wpilog"
git switch main
```

Take the first few characters after `Code:` in **your** report. You know this time machine, and its scary message about a "detached HEAD," from Section 10.9 and Chapter 26. The folder `logs` is not in Git, so your logs stay where they are.

It only works for commits that already have the tools from this chapter. For older ones, do it as in Section 25.9.

---

## 38.11 What You Built

- **A log that knows about people**: which commands they asked for, how often, and when they were unhappy.
- **A match that plays itself**, with a leak that nobody on the drive team had noticed.
- **Replay with one command**, and no line of code to change back.
- **`LogFile`**, a small library that turns 400,000 records into two maps.
- **A replay check** for the whole robot, and it now runs on every push.
- **A report on one page**, which acquitted a button and found a leak.
- **A bill for the battery**, sent to a match that was already over.
- **Eleven new tests.** 122 in all.

> **What comes next**
>
> Your report has a line for the battery, and one for the loops. You can now **see** how your robot does. In the next chapter, you will change it: gains, current limits, and speeds, for the real robot with its real weight. And after each change, you will have a page to compare with the last one.

---

## Chapter Summary

> **What you learned in Chapter 38**
>
> * Decide which questions you will have **before** the match, and let a program ask them.
> * A log keeps **one value per loop**. A command that starts and ends in the same loop is invisible, unless you **count**.
> * Drivers cannot remember when it happened. Give them a **button that leaves a mark**.
> * Start a replay from **outside** the code, with an environment variable, so that there is nothing to change back.
> * A log stores **changes**. The value at a moment is the last change before it.
> * When a replay disagrees, look at the **first** difference. The others are usually its consequences.
> * A replay check compares the code with itself. It says "**the same**," and never "right."
> * **Stator** current is what the motor feels. **Supply** current is what the battery pays: stator amps × motor volts ÷ battery volts.
> * The **highest** current causes a brownout. The current **over time** empties the battery.
> * Replay can answer a **new** question about an **old** match, if the inputs are in the log and the commit is in Git.
> * New Java: **`Map`**, with `HashMap` for looking things up and `TreeMap` for keeping them in order; `merge`, `getOrDefault`, `computeIfAbsent`, and `floorEntry`. And programs with a **`main`** of their own, which read files and run on a laptop.

---

## Exercises

### Practice

**1. Phone books on paper.** What does each of the last five lines give you? Decide first, and then try it in a small program.

```java
TreeMap<String, Integer> wins = new TreeMap<>();
wins.put("Red", 3);
wins.put("Blue", 5);
wins.put("Red", 4);
wins.merge("Blue", 2, Integer::sum);
wins.merge("Green", 1, Integer::sum);

wins.get("Red")
wins.get("Blue")
wins.getOrDefault("Yellow", 0)
wins.size()
wins.keySet()
```

**2. Where is the answer?** For each question, name the field, and say whether it is one of ours, or one that AdvantageKit writes by itself. If no field has the answer, say what you would add.

1. Was the robot on the red alliance?
2. How often did the operator press Y?
3. How often did the driver hold X while there was nothing to line up with?
4. Did the CAN bus get crowded when all motors were running?
5. Had the drivers changed the battery before the match?

**3. Does it break the replay?** For each line, imagine it in a subsystem's `periodic()`. Say whether a replay still decides the same, and why.

1. `if (Math.random() < 0.5) { ... }`
2. `if (DriverStation.isEnabled()) { ... }`
3. `if (Timer.getFPGATimestamp() > 120.0) { ... }`
4. `if (io.getPressureNow() < 80.0) { ... }`, with a method that asks the hub directly
5. `double limit = Double.parseDouble(Files.readString(Path.of("/home/lvuser/limit.txt")));`

**4. For how long?** The report says how **often** a command started. Add a method `Map<String, Double> commandSeconds()` to `MatchReport` that says for how long each command ran while the robot was enabled, and print it. Test it with a log written by hand: one command that runs for three seconds, and one that never ends. Then try it on your practice match. How long was `Eject` running in total?

**5. How deep would it sag?** A battery is not a perfect source. It loses some volts inside itself, and the more current you take, the more it loses: volts left = resting volts - amps × resistance. For a good battery with its cables, 0.020 ohms is a common estimate.

1. By hand: a battery with 12.6 V at rest, and the robot takes 200 A. What is left?
2. Write `BatterySag.volts(restingVolts, amps, ohms)`, and test it with your number.
3. Log the result as `Power/EstimatedVolts` in `logPower()`, with 12.6 V at rest. **Replay** your practice match. What is the lowest value? Would this robot have browned out? Which of the simulator's simplifications makes the number look worse than it would be?

**6. The missing test.** In "Make them fail," number 8 stayed green: the counter always says 1. Write the test that catches it. You will have to split `logCommands()`: which part of it can be a small class of its own that knows nothing about a robot? (Section 23.4 did the same with a different class.)

### Build (Competition Bot)

Make every match answer for itself.

1. On branch `match-logs`: command counts, names, and the driver's mark button (Section 38.2). Still **111 tests**.
2. The practice match, and its Gradle task (Section 38.3).
3. Replay with one command (Section 38.4).
4. `LogFile` (Section 38.5), and `ReplayCheck` (Section 38.6). Plant the raw clock, see 24 differences, and take it out again.
5. `MatchReport` (Section 38.7). Follow the leak from the report to the second when it began.
6. The battery's bill, and the replay of a match that was over (Section 38.8).
7. Eleven tests, **122 in all** (Section 38.9).
8. Open the pull request, have it reviewed against Section 38.9's checklist, wait for green, and merge.
9. On the robot: Section 38.10, Steps 1 to 6.

When a driver says "it did not work," and you can say why before the battery is changed, you are done.

> **Checkpoint**
>
> Stuck, or did the build stop working and you cannot find why? Ask your mentor for the **Chapter 38 checkpoint**: a known-good copy of the project at the end of this chapter. Do not copy it over your work. Compare it with yours, file by file (in VS Code, right-click a file and choose **Select for Compare**, then right-click yours and choose **Compare with Selected**), find the difference, and fix your own code. Then commit as usual.

### Reflect

Answer in 2 to 3 sentences each, and add your answers to `reflections.md`:

1. The operator was sure that the button was broken. What did they really know, and what was a guess? How would you tell them what you found?
2. Why do we store the **count** of a command's starts, and not just `true` when it starts?
3. `ReplayTest` was red when `Jaw` lost its `processInputs` line, but the simulator scored two points as always. Who would have noticed the bug without the test, and when?
4. Every line in `IGNORED` is a hole in the check. What could hide behind `PretendGame/`? Is that all right?
5. The compressor took 8 amps, and the drivetrain up to 303. Why was the compressor still half of the bill? Find something at home for which the same is true.
6. A teammate wants to log only what you need, to keep the file small. Another wants to log everything. Which inputs could you leave out, and what would you lose?

If any answer feels shaky, re-read Sections 38.2, 38.6, and 38.8.

### Git

On the `match-logs` branch, one commit per idea:

```bash
git add .
git commit -m "Ch38: Log commands, names, and the driver's marks"
git add .
git commit -m "Ch38: A practice match that plays itself"
git add .
git commit -m "Ch38: Replay with one command"
git add .
git commit -m "Ch38: Read a log in Java"
git add .
git commit -m "Ch38: Check a replay against the robot"
git add .
git commit -m "Ch38: One page per match"
git add .
git commit -m "Ch38: Who takes how much from the battery"
git add .
git commit -m "Ch38: Tests for the tools, and a replay on every push"
git push -u origin match-logs
```

Then practice going back to the code of an old match. You need a log that was made with **committed** code:

1. Commit everything. Play a practice match, and ask for its report. The second line should say "All changes committed." Copy the first seven characters of the commit.
2. Change `TRIP_SECONDS` in `AutoRoutines` to `3.0`, and commit that. (Now the code believes that there is time for a third piece.)
3. Run `./gradlew replayCheck "-Plog=..."` with the log from step 1. How many differences are there, and when does the first one start?
4. Go back: `git switch --detach`, and your seven characters. Check the same log again.
5. Come home with `git switch match-logs`, and take back step 2 with `git revert --no-edit HEAD`.

### Collab: The Fifteen-Minute Drill

Two pairs, or two people.

1. **Secretly**, each side hides one problem in its own copy of the project: a smaller leak, a button on the wrong command, a slower elevator, a camera that is switched off, or an idea of your own. Change the robot or the practice match, but nothing in the package `logtools`.
2. Play a practice match, and give the other side **only** the `.wpilog` file, and one sentence from the "driver." The sentence has to be honest, and it may be wrong: "The elevator is broken" for an elevator that nobody has told to move.
3. Start a clock. In fifteen minutes, find the second when it went wrong, the field that proves it, and the likely cause. Write down the order in which you looked.
4. Meet again. Which line of the report helped first? Was there a question that the report should have answered, and did not?
5. Agree on **one** new line for the report. One side writes the method, and the other writes the test, on two branches. Merge both.

### Explore

- **Your own alerts.** The report shows every alert. Which mistakes of your real robot have no alert yet? Add one, and plant the problem in the practice match.
- **Two matches, side by side.** Write a program `MatchCompare` that takes two logs in `args` and prints what is different in their reports. When would you have wanted this?
- **Other people's logs.** Many teams publish the code of their robots, and some of them use AdvantageKit. Pick one, and read what it logs with `recordOutput`. What do they want to know that you do not?
- **The other statistics.** AdvantageScope has a **Statistics** tab. Compare what it says about `RealOutputs` > `LoggedRobot` > `FullCycleMS` in a real log with the line in your report. What does it show that one line cannot?
- **How does the log know the match?** Read AdvantageKit's page about built-in logging (link below). Which of its fields does your team never look at, and which one should be in your report?

---

> **Additional Resources**
>
> The book uses WPILib 2026 and AdvantageKit 26, so these links go to the 2026 pages where there are several versions.
>
> * **AdvantageKit: Built-In Logging**: [docs.advantagekit.org](https://docs.advantagekit.org/2026/data-flow/built-in-logging) everything that is in your log without your help, and how to set up a power distribution board
> * **AdvantageKit: Traditional Replay**: [docs.advantagekit.org](https://docs.advantagekit.org/2026/getting-started/traditional-replay) where `AKIT_LOG_PATH` comes from
> * **AdvantageKit: Non-Deterministic Data Sources**: [docs.advantagekit.org](https://docs.advantagekit.org/2026/getting-started/common-issues/non-deterministic-data-sources) what else can break a replay
> * **AdvantageKit: Deterministic Timestamps**: [docs.advantagekit.org](https://docs.advantagekit.org/2026/theory/deterministic-timestamps) why there are two clocks
> * **AdvantageScope: Managing Log Files**: [docs.advantagescope.org](https://docs.advantagescope.org/overview/log-files) opening, downloading, and joining logs
> * **WPILib: On-Robot Telemetry Recording Into Data Logs**: [docs.wpilib.org](https://docs.wpilib.org/en/2026/docs/software/telemetry/datalog.html) the file format that all of this is built on
> * **WPILib: roboRIO Brownout and Understanding Current Draw**: [docs.wpilib.org](https://docs.wpilib.org/en/2026/docs/software/roborio-info/roborio-brownouts.html) what happens at 6.3 volts, and how to plan the current of a robot
> * **CTRE: Improving Performance with Current Limits**: [v6.docs.ctr-electronics.com](https://v6.docs.ctr-electronics.com/en/stable/docs/hardware-reference/talonfx/improving-performance-with-current-limits.html) stator and supply current, from the people who make the motor controller
> * **Oracle: `Map`**: [docs.oracle.com](https://docs.oracle.com/en/java/javase/17/docs/api/java.base/java/util/Map.html) all the methods, with examples for `merge` and `computeIfAbsent`

---

*Next up, Chapter 39: Full SysId and Competition Tuning. You can now see where your robot loses time, volts, and patience. It is time to get them back.*

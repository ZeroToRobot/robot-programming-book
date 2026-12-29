# Chapter 36: Full Field Auto Routines

In Chapter 32, the robot learned to drive a path by itself. In Chapter 35, it learned to pick something up and put it into a high place, as long as an operator pressed the buttons. Each of those works. They have just never met.

At the start of a match, they have to. For the first 15 to 20 seconds, depending on the year's game, nobody may touch a controller. The robot drives, reaches, grabs, lifts, and lets go, in the right order, at the right moment, and if something goes wrong, nobody can help it.

In this chapter, you write that part of the match. Very little of it is new math, and the mechanisms and the paths are finished. What is left is the hard part: **who does what, when, and what happens if it does not work?**

By the end of this chapter, your team will have:

- a small practice game, on paper, on your shop floor, and in the simulator, with a score,
- a timeline of a whole routine, worked out by hand before anything moves,
- event markers that raise the elevator while the robot is still on its way,
- a routine that scores the first piece, fetches another, and scores that too, in 15 seconds,
- a robot that gives up on a piece that is not there, and does not start a trip that it cannot finish,
- a menu of routines, for the left piece first or the right piece first, on both alliances, from only three drawn paths,
- and one hundred green tests.

On the Java side, you will write a method that takes **any number of arguments**, and you will ask questions of a whole list at once with a **stream**.

> **This is still the example robot**
>
> The elevator, the arm, and the intake are Chapter 35's, with their made-up numbers. The game in this chapter is made up as well. That is on purpose: a real game changes every January, and what you learn here should not. Section 36.10 shows how to move it all to your season's field.

> **Read this before anyone enables**
>
> Everything from Sections 32.9 and 35.13 is true at the same time now. This robot drives by itself **and** swings an arm by itself. In teleop, letting go of the sticks stops it. In autonomous, nothing does, except disabling. Stay in the simulator until your team has done Section 36.9's checks.

> **How to split this chapter**
>
> Five meetings.
>
> | Meeting | Sections | Where | Ends with |
> |---|---|---|---|
> | 1 | 36.1 to 36.3 | Anywhere, with paper | A timeline on the wall |
> | 2 | 36.4 and 36.5 | A laptop | A pretend game, 93 green tests, and five names |
> | 3 | 36.6 and 36.7 | A laptop with the PathPlanner app | Two pieces in the bin, on the screen |
> | 4 | 36.8 | A laptop | 100 green tests, and a pull request |
> | 5 | 36.9 | The robot | One piece in a real bin, with nobody at the sticks |

---

## 36.1 The Practice Game

You cannot plan a routine for "some game." So here is one, with three rules:

1. The robot starts on the tape mark, holding **one** piece.
2. **Two** more pieces lie on the floor, one on the left and one on the right.
3. A **bin** stands in front of tag 4. Every piece in the bin is a point. Autonomous lasts **15 seconds**.

```text
                 y
                 ^
     left piece  |    x (8.90, 5.65)
                 |
                 |
       MARK      |  R ->                    [ bin ]  | tag 4
     (8.0, 4.0)  |                       (10.60, 4.04)
                 |
                 |
    right piece  |    x (8.90, 2.42)
                 +------------------------------------> x
                       away from the blue wall
```

You know this place. It is Chapter 31's tape mark and Chapter 34's printed tag, so your shop floor is still a true piece of the 2026 field. Only the bin and the pieces are new.

The numbers are not random. Each one follows from something your robot can or cannot do:

| Number | Where it comes from |
|---|---|
| The robot scores from (10.11, 4.04), facing the tag | 1.2 meters in front of the tag, like `AlignToTag` (Section 34.6). Much closer, and the camera loses the tag |
| The bin is 0.49 m farther, at x = 10.60 | At `HIGH`, the intake reaches 0.49 m ahead of the arm's joint (Section 35.11) |
| The robot picks up the left piece from (8.90, 5.10), facing left (90 degrees) | At `FLOOR`, the intake reaches 0.56 m ahead, so it comes down at y = 5.66 |
| The right piece is at y = 2.42 | The left one, mirrored across the field's long middle line at y = 4.035: 2 × 4.035 - 5.65 |

We pretend here that the arm's joint sits right above the middle of the robot. On your robot, measure how far in front of the middle it is, and add that to both reaches.

These places belong to the program too. Add a group to `Constants.java`, below `FieldConstants`:

```java
    /**
     * The practice game (Section 36.1), on the blue side. EXAMPLE numbers: your season's come from its manual.
     * The paths in PathPlanner must agree with these places.
     */
    public static final class PracticeGame {
        private PracticeGame() {}

        // The bin stands in front of tag 4. This is its middle.
        public static final Translation2d BIN = new Translation2d(10.60, 4.04);
        public static final Translation2d LEFT_PIECE = new Translation2d(8.90, 5.65);
        // The same place on the other side of the field's long middle line, which is at y = 4.035.
        public static final Translation2d RIGHT_PIECE = new Translation2d(8.90, 2.42);

        // How long autonomous lasts. Look it up every season.
        public static final double AUTO_SECONDS = 15.0;
    }
```

> **Check yourself**
>
> Somebody shortens the arm by 10 centimeters. Which places in the table move? Which ones do not? (Answer at the end of the next section.)

---

## 36.2 Fifteen Seconds on Paper

Before you draw a path, find out whether the plan fits. You already know how long everything takes, because you worked it out in earlier chapters.

**Driving.** Our learner limits are 1.0 meter per second and 1.0 meter per second squared, so a path takes its length plus one second (Section 32.2):

| Path | Length | Time |
|---|---|---|
| From the mark to the bin | 2.11 m | 3.1 s |
| From the bin to a piece, in a curve | about 1.8 m | 2.8 s |
| From a piece back to the bin | about 1.8 m | 2.8 s |

**Mechanisms.** From the trapezoids and triangles of Section 35.4:

| Move | What happens | Time |
|---|---|---|
| `STOW` to `HIGH` | Lift 0.95 m (1.45 s), then swing out 55 degrees (0.64 s) | 2.1 s |
| `HIGH` to `STOW` | The same, backward | 2.1 s |
| `STOW` to `FLOOR`, or back | Swing 110 degrees | 0.9 s |
| Rollers: take a piece in, or let it go | | 0.3 s each |

Now play it the careful way: **one thing at a time**. Drive, stop, lift, let go, fold up, drive, stop, reach down, and so on.

| Step | Seconds | Clock at the end |
|---|---|---|
| Drive to the bin | 3.1 | 3.1 |
| Up to `HIGH` | 2.1 | 5.2 |
| Let go | 0.3 | 5.5 |
| Fold up | 2.1 | 7.6 |
| Drive to a piece | 2.8 | 10.4 |
| Reach down | 0.9 | 11.3 |
| Take it in | 0.3 | 11.6 |
| Fold up | 0.9 | 12.5 |
| Drive to the bin | 2.8 | **15.3** |

Time is up. The robot rolls toward the bin with a piece in its hands. One point.

Look at the table again. The wheels stand still for 6.6 of the first 12.5 seconds, and they are waiting for the elevator or the arm. Then the elevator waits for the wheels. They are taking turns, and nothing forces them to. Going up does not need the robot to stand still, and neither does reaching down.

So draw it the other way: one row for the wheels, one for the mechanisms.

```text
seconds     0    1    2    3    4    5    6    7    8    9    10   11   12   13
wheels      |== to the bin ===| |= to the piece =|== to the bin ==| |
mechanisms  |fold|   |== up ==| |== down =======||fold||== up ===|  |= fold up =|
rollers     hold              out   pull ........in  hold          out
                              ^                                   ^
                              1 point                             2 points
```

The second point comes at about **10.6 seconds** instead of about 17.5, and the robot is folded up again before 13. Nothing moves faster than before. Same motors, same limits, and no waiting.

> **The bottleneck, in one sentence**
>
> A step costs time only if something else has to **wait** for it. Making the elevator twice as fast would save almost nothing here, because it is ready when the robot arrives. Look for the row that everybody waits for, and work on that one.

### When must it start?

The robot should arrive and be ready **at the same moment**. So count backward from the end. The way to the bin will take about 3.5 seconds (more on that in Section 36.6). Going up takes 2.1. So it has to start no later than 3.5 - 2.1 = **1.4 seconds** after the robot leaves.

What if you get it slightly wrong? If it starts too late, the robot stands in front of the bin and waits a moment. If it starts too early, the robot drives fast with its weight up high. The first mistake costs a few tenths of a second. The second one can cost a robot. When you are unsure, start later.

*Answer to the check:* The two places where the **robot** stands move closer, by 10 centimeters times the cosine of the arm's angle: about 9 centimeters at the piece, and 8 at the bin. The piece, the bin, and the tag stay where they are. If you ever have to choose, move the robot's path, because the field will not move for you.

---

## 36.3 Who Is in Charge?

In Chapter 32, you put an **event marker** on a path: a point where something starts while the robot keeps driving. It lit a light. Now it will raise an elevator. That sounds like a small change, but a light does not care if somebody forgets about it. Three facts about markers decide whether this works.

**Fact 1: an auto owns everything it touches.** In Section 35.11, you learned that a command group requires every subsystem that any part of it needs, for the whole time. An auto is one big group. From the first path to the last step, it owns the drive, the elevator, the arm, and the intake. All of their default commands wait. Nobody runs Keep Or Rest, unless the auto says so.

**Fact 2: the end of the path cuts everything off.** A command that a marker started belongs to that path. When the path ends, PathPlanner interrupts whatever is still running. If the arm needs a tenth of a second more, it does not get it.

**Fact 3: a command that ends leaves its motors on.** Chapter 32 said it: motors remember. For the elevator, that is a gift. It was told to go to a height, and it goes on holding that height. For the rollers, it is a trap. They were told "pull with 6 volts," and they keep pulling.

From these three facts comes one rule for the whole chapter:

> **Markers start things. Steps finish them.**
>
> A marker on a path **starts** a move early, and nobody counts on it being done. After the path, a step of the auto asks for the **same** move again, waits until it is really there, and only then goes on.

Does asking twice not start everything over? No, and this is where Chapter 35 pays you back. `Superstructure` does not follow a list of steps. It looks at the robot in every loop and decides. If the carriage is already most of the way up, the second request just finishes the rest. If it is there, the request ends at once. A sequence that remembered its place would tuck the arm in again and start from the beginning.

> **Check yourself**
>
> Suppose the marker sits so late that only half of the lift fits before the path ends. What does the robot do, step by step? What would it do if there were only the marker, and no step after the path?

> **Answer**
>
> The path ends, and the marker's command is interrupted. The elevator keeps going, because its motor remembers its goal. In the next loop, the step asks for `HIGH` again, and waits. The robot stands in front of the bin for about a second, then the arm swings out, and the piece drops into the bin. Without the step, the auto would go on to "let go" at once, with the arm still tucked, and drop the piece on its own robot.

There is another way to use markers, called an `EventTrigger`. It hands the command to the normal scheduler, so it is not cut off at the end of the path. But PathPlanner's documentation warns about it: if that command needs a subsystem that the auto owns, the **whole auto** is interrupted. Think of Fact 1. We will stay with one owner. It is easier to think about, and when the auto is cancelled, everything stops together.

### A robot that is tall should be slow

One more rule before you build. In teleop, Chapter 35 switches the driver to slow mode whenever the carriage is above half a meter. Paths do not know about that. They do what is drawn.

So we make the same rule for ourselves: **while the robot is tall, at most 0.5 meters per second.** You will draw it into the paths in Section 36.6, and a test will watch over it in Section 36.8.

The carriage starts from the bottom with 2.0 meters per second squared. It covers the first quarter meter in half a second, and the second quarter meter, at full speed, in another quarter. So the robot is tall **0.75 seconds** after the lift starts. By then, it must be slow.

---

## 36.4 A Game for the Simulator

At the moment, the pretend floor is covered with pretend game pieces. The rollers find one wherever the arm comes down (Section 35.10). For an autonomous routine, that is a simulator that always says yes. A robot that stops half a meter away from the piece would pick it up anyway, and you would believe your path was right.

So the simulator gets a better game: two pieces, each in one place, a bin, and a score. You will need two pieces of Java for it.

### New Java: asking a whole list

`PretendGame` will keep the places of the pieces in a list. One question comes up again and again: **is any of them close to the intake?** You could write a loop:

```java
boolean found = false;
for (Translation2d piece : pieces) {
    if (piece.getDistance(spot) < 0.15) {
        found = true;
    }
}
```

There is nothing wrong with that. It is five lines about **how** to look. Java has another way to write it that only says **what** you want:

```java
boolean found = pieces.stream().anyMatch(piece -> piece.getDistance(spot) < 0.15);
```

`stream()` sends the elements of a list past you, one after another, like boxes on a conveyor belt. Behind it, you put stations. Each station gets a lambda (Chapter 19), and that lambda sees every element:

| Station | What it does | Example |
|---|---|---|
| `filter` | Lets only some of them pass | `.filter(piece -> piece.getX() > 8.0)` |
| `map` | Turns each one into something else | `.map(piece -> piece.getY())` |
| `anyMatch` | Ends the belt: was there one like this? | `.anyMatch(piece -> piece.getY() > 5.0)` |
| `count` | Ends the belt: how many arrived? | `.count()` |
| `toList` | Ends the belt: collects them in a new list | `.toList()` |
| `toArray` | Ends the belt: collects them in an array | `.toArray(Pose2d[]::new)` |

The last station decides what you get. The original list does not change. A stream can be used once. If you have another question, start another one.

The lambda in `filter` and `anyMatch` takes one thing and answers yes or no. That shape has a name, `Predicate<T>`, and it belongs to the same family as `Supplier<T>` from Chapter 32. Its method is called `test`. Our game will need one: "is the superstructure at **this** goal?" is a `Predicate<Goal>`.

A list has a few such methods of its own. `pieces.removeIf(...)` takes out every element for which the answer is yes, and `pieces.replaceAll(...)` swaps each one for something else.

> **Stream or loop?**
>
> Use whichever one you can read aloud. "Is any piece closer than 15 centimeters?" is a stream. If you need three `if`s and a counter, it is a loop. Streams make a little garbage for Java to clean up, so real robot code that runs fifty times a second should not be full of them. Here, it is only the simulator.

### How far does it reach?

The game must know where the intake is. `Goal` knows the angle, so let it do the math. In `Goal.java`, import `frc.robot.subsystems.arm.ArmConstants`, and add a method at the end:

```java
    /** How far the intake reaches out in front of the arm's joint (Section 35.11). */
    public double reachMeters() {
        return ArmConstants.LENGTH_METERS * armAngle.getCos();
    }
```

### The game

`PretendGame.java`, in `frc.robot.subsystems.intake`:

```java
package frc.robot.subsystems.intake;

import com.pathplanner.lib.util.FlippingUtil;
import edu.wpi.first.math.geometry.Pose2d;
import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.math.geometry.Transform2d;
import edu.wpi.first.math.geometry.Translation2d;
import frc.robot.Constants.PracticeGame;
import frc.robot.superstructure.Goal;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Predicate;
import java.util.function.Supplier;
import org.littletonrobotics.junction.Logger;

/** Simulator only: where the game pieces of the practice game really are, and the score (Section 36.4). */
public class PretendGame {
    // How far the intake may miss by, sideways or lengthwise, and still get the piece, or hit the bin.
    private static final double PICK_UP_REACH_METERS = 0.15;
    private static final double BIN_RADIUS_METERS = 0.25;

    private final Supplier<Pose2d> robot;
    private final Predicate<Goal> isAt;

    private final List<Translation2d> pieces = new ArrayList<>();
    private Translation2d bin = PracticeGame.BIN;
    private boolean robotIsLoaded = false;
    private int score = 0;

    /**
     * @param robot where the robot really is
     * @param isAt whether the elevator and the arm are at a goal
     */
    public PretendGame(Supplier<Pose2d> robot, Predicate<Goal> isAt) {
        this.robot = robot;
        this.isAt = isAt;
        setUp(false);
    }

    /**
     * Put every piece back, and set the score to zero.
     *
     * @param red true to set it up on the red side of the field
     */
    public final void setUp(boolean red) {
        score = 0;
        bin = red ? FlippingUtil.flipFieldPosition(PracticeGame.BIN) : PracticeGame.BIN;
        pieces.clear();
        pieces.add(PracticeGame.LEFT_PIECE);
        pieces.add(PracticeGame.RIGHT_PIECE);
        if (red) {
            pieces.replaceAll(FlippingUtil::flipFieldPosition);
        }
    }

    /** Put a piece between the rollers by hand, the way you load a robot before a match. */
    public void loadRobot() {
        robotIsLoaded = true;
    }

    /** Take the pieces near this spot away: somebody else was faster. */
    public void removePieceNear(Translation2d spot) {
        pieces.removeIf(piece -> piece.getDistance(spot) < PICK_UP_REACH_METERS);
    }

    /** How many pieces are in the bin. */
    public int getScore() {
        return score;
    }

    /** Are the rollers down on the floor, right at a piece? */
    boolean isPieceInReach() {
        return isAt.test(Goal.FLOOR)
            && pieces.stream().anyMatch(piece -> piece.getDistance(intakeSpot(Goal.FLOOR)) < PICK_UP_REACH_METERS);
    }

    /** The rollers have a piece now, so it is no longer on the floor. */
    void pickedUp() {
        removePieceNear(intakeSpot(Goal.FLOOR));
    }

    /** The rollers have let go. High above the bin, that is a point. Anywhere else, the piece is lost. */
    void letGo() {
        if (isAt.test(Goal.HIGH) && bin.getDistance(intakeSpot(Goal.HIGH)) < BIN_RADIUS_METERS) {
            score++;
        }
    }

    /** Did somebody load the robot since the last time we asked? */
    boolean takeLoadedPiece() {
        boolean loaded = robotIsLoaded;
        robotIsLoaded = false;
        return loaded;
    }

    /** Show the pieces and the score in AdvantageScope. */
    void log() {
        Logger.recordOutput("PretendGame/Pieces", pieces.stream()
            .map(piece -> new Pose2d(piece, Rotation2d.kZero))
            .toArray(Pose2d[]::new));
        Logger.recordOutput("PretendGame/Score", score);
    }

    /** The spot on the carpet that is right below the intake when the arm is at this goal. */
    private Translation2d intakeSpot(Goal goal) {
        return robot.get().transformBy(new Transform2d(goal.reachMeters(), 0.0, Rotation2d.kZero)).getTranslation();
    }
}
```

Walk through it:

- It gets the robot's **true** place, not the pose the robot believes in. Whether a piece is under the rollers has nothing to do with what the robot thinks.
- **`isPieceInReach()`** needs two things: the arm is down, and a piece is within 15 centimeters. Miss by more, and the rollers turn over an empty floor.
- **`letGo()`** checks the same two things at the bin. Let go at the wrong height or in the wrong place, and the piece is simply gone.
- **`loadRobot()`** is you, putting in the first piece before the match. **`removePieceNear()`** is another robot that was faster. You will want that one for a test.
- `FlippingUtil` is PathPlanner's own flip for the red side. If the game used different arithmetic from the paths, you would be testing the arithmetic.

### The rollers ask the game

`IntakeIOSim` used to ask "is the arm at the floor?" Now it asks the game. The whole file:

```java
package frc.robot.subsystems.intake;

import edu.wpi.first.math.system.plant.DCMotor;
import edu.wpi.first.math.system.plant.LinearSystemId;
import edu.wpi.first.math.util.Units;
import edu.wpi.first.wpilibj.simulation.DCMotorSim;

/** Pretend rollers, in a pretend game (Sections 35.10 and 36.4). */
public class IntakeIOSim implements IntakeIO {
    private static final double LOOP_SECONDS = 0.02;
    private static final double ROLLER_INERTIA_KG_METERS_SQUARED = 0.002;
    private static final DCMotor MOTOR = DCMotor.getKrakenX60(1);
    // The rollers must turn this far to pull a piece all the way in, or to push it all the way out.
    private static final double ROTATIONS_PER_PIECE = 5.0;

    private final PretendGame game;
    private final DCMotorSim rollers = new DCMotorSim(
        LinearSystemId.createDCMotorSystem(MOTOR, ROLLER_INERTIA_KG_METERS_SQUARED, IntakeConstants.GEAR_RATIO), MOTOR);
    private double volts = 0.0;
    // How far a piece has come in: 0 is not at all, and ROTATIONS_PER_PIECE is all the way.
    private double pieceRotations = 0.0;

    /** @param game knows where the pieces are, and keeps the score */
    public IntakeIOSim(PretendGame game) {
        this.game = game;
    }

    @Override
    public void updateInputs(IntakeIOInputs inputs) {
        rollers.setInputVoltage(volts);
        rollers.update(LOOP_SECONDS);

        double turned = Units.radiansToRotations(rollers.getAngularVelocityRadPerSec()) * LOOP_SECONDS;
        // A new piece can come in only where one lies. One that is already in can always move.
        boolean wasIn = isPieceIn();
        if (pieceRotations > 0.0 || game.isPieceInReach()) {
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
        inputs.appliedVolts = volts;
        inputs.currentAmps = Math.abs(rollers.getCurrentDrawAmps());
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

### In `RobotContainer`

A new field, below `pretendRobot`:

```java
    // The simulated game: where the pieces are, and the score (Section 36.4).
    private final PretendGame pretendGame;
```

In the constructor, right before the switch for `intakeIO`:

```java
        pretendGame = new PretendGame(pretendRobot::getTruePose, superstructure::isAt);
```

and in that switch, the `SIM` line becomes:

```java
            case SIM -> new IntakeIOSim(pretendGame);
```

The driver's **Back** button already puts the pretend robot on the mark. Let it set up the rest of the game too:

```java
                    // In the simulator, this button is also your hands: they set up the whole game.
                    pretendRobot.placeAt(mark);
                    pretendGame.setUp(FieldDirections.isRed());
                    pretendGame.loadRobot();
```

And one more door for the tests, next to `getPretendRobot()`:

```java
    /** For tests: the simulated game, to load the robot, to steal a piece, or to read the score. */
    PretendGame getPretendGame() {
        return pretendGame;
    }
```

The new import is `frc.robot.subsystems.intake.PretendGame`.

### Two old tests need to know

`IntakeTest` builds its own `IntakeIOSim`, and it no longer compiles. Give it a game, with the robot standing right in front of a piece. In `setUp()`:

```java
        // Right in front of the left piece (Section 36.4). atFloor says whether the arm is down.
        Pose2d robot = new Pose2d(8.34, 5.65, Rotation2d.kZero);
        intake = new Intake(new IntakeIOSim(new PretendGame(() -> robot, goal -> atFloor)));
```

`PickUpTest` does compile, and would fail: it reaches down at the tape mark, and there is nothing there anymore. Move the robot first:

```java
        // Since Chapter 36, the pretend floor is no longer covered with pieces: stand in front of one.
        robotContainer.getPretendRobot().placeAt(
            new Pose2d(PracticeGame.LEFT_PIECE.minus(new Translation2d(0.56, 0.0)), Rotation2d.kZero));
```

`IntakeTest` needs the imports `Pose2d` and `Rotation2d`. `PickUpTest` needs those two, `Translation2d`, and `frc.robot.Constants.PracticeGame`.

Build. **93 tests, all green.** Commit: `Ch36: A practice game for the simulator`.

> **You changed two tests. Is that allowed?**
>
> Yes, if you can say why. The tests promised "in front of a piece, the robot picks it up." That is still the promise. What changed is how much floor counts as "in front of a piece." If you ever change a test only because it is red, and you cannot finish the sentence "it used to promise ..., and now it promises ...," stop. The test is probably right.

---

## 36.5 Five Names

PathPlanner's files hold names, and your code says what the names mean (Section 32.6). This routine needs five. Sort them by the rule from Section 36.3:

| Name | Where it goes | What it does |
|---|---|---|
| `Fold Up` | A marker | Starts going to `STOW`, and holds on to the piece |
| `Raise` | A marker | Starts going to `HIGH`, **if** there is a piece |
| `Reach Down` | A marker | Starts going to `FLOOR`, with the rollers pulling |
| `Grab` | A step | Waits until a piece is in, or gives up after one second |
| `Score` | A step | Finishes going up, then lets go. Without a piece, does nothing |

They get their own class, because `RobotContainer` is long enough. Create `AutoRoutines.java` in `frc.robot.commands`:

```java
package frc.robot.commands;

import com.pathplanner.lib.auto.NamedCommands;
import edu.wpi.first.wpilibj2.command.Command;
import frc.robot.subsystems.drive.Drive;
import frc.robot.subsystems.intake.Intake;
import frc.robot.superstructure.Goal;
import frc.robot.superstructure.Superstructure;
import org.littletonrobotics.junction.Logger;

/** Whole autonomous routines: driving, picking up, and scoring, with nobody at the sticks (Chapter 36). */
public class AutoRoutines {
    // How long each step may take before we give up on it and go on (Section 36.5).
    private static final double GRAB_SECONDS = 1.0;
    private static final double RAISE_SECONDS = 2.5;
    private static final double EJECT_SECONDS = 1.0;

    private final Drive drive;
    private final Superstructure superstructure;
    private final Intake intake;

    public AutoRoutines(Drive drive, Superstructure superstructure, Intake intake) {
        this.drive = drive;
        this.superstructure = superstructure;
        this.intake = intake;
    }

    /** Give PathPlanner a command for every name in our paths and autos. Call it before any auto is loaded. */
    public void registerNamedCommands() {
        // For event markers: these start something while the robot is driving. The end of the path cuts them off.
        register("Reach Down", reachDown());
        register("Fold Up", carryTo(Goal.STOW));
        register("Raise", carryTo(Goal.HIGH).onlyIf(intake::hasPiece));
        // For between the paths: these finish it while the robot stands still. Each one gives up after a while.
        register("Grab", reachDown().until(intake::hasPiece).withTimeout(GRAB_SECONDS).unless(intake::hasPiece));
        register("Score", score());
    }

    /** Go down with the rollers turning. Never ends by itself: a piece that is in is held until somebody else decides. */
    private Command reachDown() {
        return superstructure.goTo(Goal.FLOOR)
            .alongWith(intake.takeIn().andThen(intake.keepOrRest()));
    }

    /** Move the elevator and the arm, and keep a gentle grip on whatever we hold. */
    private Command carryTo(Goal goal) {
        return superstructure.goTo(goal).deadlineFor(intake.keepOrRest());
    }

    /** Get all the way up, and let go. Without a piece, or without getting there, do nothing. */
    private Command score() {
        return carryTo(Goal.HIGH).withTimeout(RAISE_SECONDS)
            .andThen(intake.eject().withTimeout(EJECT_SECONDS).onlyIf(() -> superstructure.isAt(Goal.HIGH)))
            .onlyIf(intake::hasPiece);
    }

    /** Also write the name into the log at the moment when it starts, so that we can see who did what, and when. */
    private static void register(String name, Command command) {
        NamedCommands.registerCommand(
            name, command.beforeStarting(() -> Logger.recordOutput("Auto/LastStep", name)));
    }
}
```

Read it from the bottom up.

**`carryTo`** moves the superstructure, and the rollers keep a gentle grip the whole way. You know the trap from Section 35.11: a group has to say what the intake does.

**`reachDown`** goes to the floor while the rollers pull. When a piece is in, `takeIn()` ends, and `keepOrRest()` takes over. That one never ends, so `reachDown` never ends either. As a marker, that is right: the end of the path will cut it off.

It took us two tries to get there. Our first version ended by itself as soon as a piece was in. That sounds sensible. But the path was still going, and after that, nobody told the rollers anything. They kept pulling with 6 volts on a piece they already had, until the path was over. Fact 3.

**`Grab`** is the same movement as a step, so it has to end. `until(intake::hasPiece)` is the good ending, and `withTimeout` is the other one. `unless` is the opposite of `onlyIf`: if the piece came in during the path, `Grab` is skipped.

**`score`** has two questions and two timeouts. Is there a piece? If not, skip all of it. Did it get up within 2.5 seconds? If the elevator is stuck, `isAt(Goal.HIGH)` is false, and the robot does **not** let go. A piece that is still in the rollers can be scored in teleop. A piece on the floor under your own robot cannot.

**`register`** gives PathPlanner the command, and writes its name into the log at the moment it is asked to start, even if it then finds nothing to do. When something goes wrong at an event, `Auto/LastStep` is the first line you will look at.

> **Every step has a way out**
>
> Look at the two steps, and ask of each: "What if this never happens?" In teleop, a person notices that the robot is waiting for something. In autonomous, a robot that waits for a piece that is not there waits until time is up. Chapter 12 gave every step a timeout, and it was never more important than here.

> **Check yourself**
>
> `Raise` has `onlyIf(intake::hasPiece)`. When is that question asked: when `AutoRoutines` is created, when the auto starts, or when the robot passes the marker? (Answer at the end of Section 36.6.)

In `RobotContainer`, a field:

```java
    // Autonomous routines with driving and scoring (Chapter 36).
    private final AutoRoutines autoRoutines;
```

And in the constructor, right after `Orange Light` is registered and **before** `PathFollowing.configure(drive)`:

```java
        autoRoutines = new AutoRoutines(drive, superstructure, intake);
        autoRoutines.registerNamedCommands();
```

Section 32.7's order still holds: first the names, then the introduction, and only then the autos. PathPlanner looks a name up once, at the moment when it **loads** a file. A name that is registered later is not found, and you get a warning and a command that does nothing.

Build and commit: `Ch36: Named commands for picking up and scoring`.

---

## 36.6 Draw It

Open your project in the PathPlanner app. You will draw three paths and two autos. Type the numbers, as in Chapter 32, so that your tests will match the book's.

### A slow zone

Each of the three paths needs something new: a part where the robot must be slow. In the path's panel, open **Constraint Zones**, and add one. It has a start and an end, which count along the path like an event marker's (0 is the start, 1 is the end), and its own limits. Set Max Velocity to **0.5**, and leave the others as they are (1.0, 180, 360, and a Nominal Voltage of 12). Give it the name `Tall`.

Type the **End Pos first**, and then the Start Pos. A new zone goes from 0 to 0, and the app does not let a zone start after its end. If you type a Start Pos of 0.7 first, it silently jumps back to 0, and your robot is slow for the whole path.

PathPlanner plans for it. The robot slows down **before** the zone starts, so that it is at 0.5 when it gets there.

### Path 1: Mark To Goal

| | X Position (M) | Y Position (M) | Heading (Deg) | Control Length (M) | Link |
|---|---|---|---|---|---|
| Start Point | 8.0 | 4.0 | 0 | Next: 0.7 | `Mark` |
| End Point | 10.11 | 4.04 | 0 | Previous: 0.7 | `Goal` |

- **Ideal Starting State** and **Goal End State:** velocity 0, rotation 0.
- **Event markers**, not zoned: `Fold Up` at **0**, and `Raise` at **0.45**. Each one has a Named Command with the same name inside, as in Section 32.6.
- **Constraint zone** `Tall`: from **0.7** to **1.0**.

Why `Fold Up` at the very start, when the robot is folded up already? Two reasons. The elevator does not know its height yet, and `goTo` homes it first (Section 35.6). That takes about a third of a second, and it can happen while the robot starts to roll. And the rollers must hold on to the first piece. Without this marker, nobody tells them to until `Raise`, almost a meter later. (Fact 1.)

And why 0.45? The app shows the time of the path: about **3.5 seconds**. It was 3.1 on paper, and the slow zone costs the rest. In Section 36.2 you counted back to 1.4 seconds. By then the robot has gone about 0.9 of its 2.1 meters, which is roughly 0.4 of the way. That was our first try. In the simulator, the carriage then passed half a meter while the robot was still slowing down, at almost 0.7 meters per second. So we moved the marker a little later. The arm still gets there just before the wheels stop, and the point comes at the same moment. When you are unsure, start later.

### Path 2: Goal To Piece

| | X Position (M) | Y Position (M) | Heading (Deg) | Control Length (M) | Link |
|---|---|---|---|---|---|
| Start Point | 10.11 | 4.04 | 180 | Next: 0.6 | `Goal` |
| End Point | 8.90 | 5.10 | 90 | Previous: 0.6 | `Piece` |

- **Ideal Starting State:** velocity 0, rotation **0**. **Goal End State:** velocity 0, rotation **90**.
- **Event marker:** `Reach Down` at **0**.
- **Constraint zone** `Tall`: from **0** to **0.3**.

The robot backs away from the bin, turns to its left on the way, and arrives **facing** the piece. It moves in the direction it faces for the last part, so the rollers come to the piece from behind, and not from the side.

This time, the slow part is at the beginning. The robot leaves the bin with its elevator all the way up, and it takes about 1.2 seconds until the carriage is below half a meter.

### Path 3: Piece To Goal

| | X Position (M) | Y Position (M) | Heading (Deg) | Control Length (M) | Link |
|---|---|---|---|---|---|
| Start Point | 8.90 | 5.10 | -90 | Next: 0.6 | `Piece` |
| End Point | 10.11 | 4.04 | 0 | Previous: 0.6 | `Goal` |

- **Ideal Starting State:** velocity 0, rotation **90**. **Goal End State:** velocity 0, rotation **0**.
- **Event markers:** `Fold Up` at **0**, and `Raise` at **0.3**.
- **Constraint zone** `Tall`: from **0.6** to **1.0**.

`Raise` interrupts `Fold Up`, because both need the elevator and the arm. That is fine. The arm is on its way up, and up is where it should go.

### Where is the path for the right piece?

There is none, and you will not draw one. The right side is the mirror image of the left side, and PathPlanner can mirror a whole auto when it loads it. Three paths instead of five, and when you move the bin, both sides move.

### Two autos

1. **`First Piece`**: check **Reset Odometry**. Then two commands: Follow Path `Mark To Goal`, and Named Command `Score`.
2. **`One Trip`**: **uncheck** Reset Odometry. Then four commands: Follow Path `Goal To Piece`, Named Command `Grab`, Follow Path `Piece To Goal`, Named Command `Score`.

`One Trip` is not a whole routine. It is a building block that starts in the middle. By that time, the robot has a pose that the camera has been correcting all along. If the trip reset it to "exactly at the goal," it would throw that away. Chapter 32 said to check the box on every auto that **starts a match**. This one never does.

Look at `git status`: three new paths and two new autos. Commit them: `Ch36: Paths with markers and slow zones, and two autos`.

*Answer to the check:* when the robot passes the marker. `onlyIf` keeps the question, not the answer, and asks it each time the command starts. That is why `intake::hasPiece` has no parentheses behind it (Chapter 19's "now or later?").

---
## 36.7 Routines That Decide

You have two building blocks. A whole routine is `First Piece`, and then as many trips as there is time for, in an order that a person picks before the match. You could draw each combination in the app. Or you could write **one** method that builds them all.

### New Java: any number of arguments

What should such a method take? One trip? Two? None? You have called methods like this for a long time. `Commands.sequence(a, b)` works, and so does `Commands.sequence(a, b, c, d)`. Nobody wrote one version for each count. The secret is three dots:

```java
static double average(double... numbers) {
    double total = 0.0;
    for (double number : numbers) {
        total += number;
    }
    return total / numbers.length;
}
```

This is called **varargs**, for "variable number of arguments." The caller writes a list with commas, and Java packs it into an array. Inside the method, `numbers` **is** an ordinary array, with a `length`.

```java
average(7.1, 6.9, 7.0)   // numbers is {7.1, 6.9, 7.0}
average(7.1)             // numbers is {7.1}
average()                // numbers is {}, and length is 0
```

Two rules come with it. The three dots can only be on the **last** parameter, because Java has to know where the list ends. And the list may be **empty**, so ask yourself what your method does then. This one divides zero by zero, and the answer is `NaN`, "not a number." It does not crash. It just makes every number that touches it `NaN`, too. Practice 5 fixes that.

### The routine

Add these to `AutoRoutines`. First an enum, at the top of the class:

```java
    /** Which piece to fetch, as a blue driver sees them. On red, everything turns around together. */
    public enum Side { LEFT, RIGHT }
```

Another constant, and a clock:

```java
    // One whole trip, and folding up after it. Measured in the simulator (Section 36.7).
    private static final double TRIP_SECONDS = 9.0;
```

```java
    private final Timer clock = new Timer();
```

And three methods:

```java
    /**
     * The whole routine: score the piece that we start with, and then make trips while there is time.
     *
     * @param sides which piece to fetch on each trip, in order. None at all is fine
     */
    public Command firstPieceThen(Side... sides) {
        Command routine = Commands.runOnce(clock::restart).andThen(new PathPlannerAuto("First Piece"));
        for (Side side : sides) {
            Command trip = new PathPlannerAuto("One Trip", side == Side.RIGHT);   // true mirrors every path
            routine = routine.andThen(trip.onlyIf(this::hasTimeForATrip));
        }
        return routine.andThen(foldUpAndHold());
    }

    /** Wheels still, mechanisms folded, rollers quiet. Every routine ends like this, and it never ends by itself. */
    private Command foldUpAndHold() {
        return drive.holdStill()
            .alongWith(superstructure.goTo(Goal.STOW), intake.keepOrRest());
    }
```

```java
    private boolean hasTimeForATrip() {
        return PracticeGame.AUTO_SECONDS - clock.get() >= TRIP_SECONDS;
    }
```

The new imports are `com.pathplanner.lib.commands.PathPlannerAuto`, `edu.wpi.first.wpilibj.Timer`, `edu.wpi.first.wpilibj2.command.Commands`, and `frc.robot.Constants.PracticeGame`.

- **`firstPieceThen(Side... sides)`** starts a clock and plays `First Piece`. Then it adds one trip for each side. `firstPieceThen()` is just the first piece. `firstPieceThen(Side.LEFT, Side.RIGHT)` is everything.
- **`new PathPlannerAuto("One Trip", true)`** loads the same file, with every path mirrored. The commands on the markers are the same.
- **`foldUpAndHold()`** is how every routine ends. The arm comes in, the elevator comes down, and the wheels stand still. In Chapter 35, you saw what an elevator does when the robot is disabled, and at the end of autonomous, that is what happens. It should already be down.

> **Left of what?**
>
> `LEFT` is the left of a **blue** driver. On red, PathPlanner turns the whole field half around, so a red driver's left piece is `LEFT` for them, too. Mirroring and flipping are two different things. Flipping is about which alliance you are. Mirroring is about which piece you want. A red robot that goes to the right piece gets both.

### Is there time?

`onlyIf(this::hasTimeForATrip)` is asked at the moment when the trip would start. How long is a trip? Measure it. In our simulator, a trip takes 7.0 seconds, from leaving the bin to letting go of the next piece. Folding up takes 1.9 more. That is 8.9, so `TRIP_SECONDS` is **9.0**.

The first piece is in after 3.9 seconds. 15.0 - 3.9 = 11.1, which is more than 9, so the first trip starts. It ends at 10.9. Now there are 4.1 seconds left, and the second trip does **not** start. The robot folds up, and waits.

Why not try anyway? There is nothing to win. The trip would need 7 seconds, and it has 4. It would end with a robot standing somewhere at a piece, with its arm on the floor, and then everything goes limp. Starting teleop folded, next to the bin, is worth more.

> **Whose clock?**
>
> WPILib has `DriverStation.getMatchTime()`, the time left in this part of the match. On a real field it is what the field says, but its Javadoc calls it approximate, and in your shop it means nothing unless you start a practice match. Our own `Timer` works the same everywhere, and in tests.

### The menu

In `RobotContainer.configureAutoChooser`, add three lines below the others:

```java
            autoChooser.addOption("First Piece", autoRoutines.firstPieceThen());
            autoChooser.addOption("First, Left, Right", autoRoutines.firstPieceThen(Side.LEFT, Side.RIGHT));
            autoChooser.addOption("First, Right, Left", autoRoutines.firstPieceThen(Side.RIGHT, Side.LEFT));
```

A door for the tests:

```java
    /** For tests: the routines, to build one that is not on the menu. */
    AutoRoutines getAutoRoutines() {
        return autoRoutines;
    }
```

And two imports: `frc.robot.commands.AutoRoutines` and `frc.robot.commands.AutoRoutines.Side`.

"First, Left, Right" and "First, Right, Left" look like the same routine, and with 15 seconds, each one fetches just one piece. But they fetch a **different** one. Before a match, you talk to your two partners. If one of them wants the left piece, you take the right one.

### Watch it

Run **WPILib: Simulate Robot Code**, and connect AdvantageScope and Elastic. In the simulator's **FMS** window, set the **Alliance Station** to **Blue 1**. In the **2D Field** tab, you want:

- `RealOutputs` > `Drive` > `Pose` as the robot, and `PretendRobot` > `TruePose` as the ghost (Section 34.6),
- `RealOutputs` > `PretendGame` > `Pieces`. Click its icon, and choose **Arrow**. Two little arrows appear, where the pieces lie,
- `RealOutputs` > `PathPlanner` > `ActivePath` as a trajectory.

Next to it, open the **Mechanism** tab from Section 35.12. And open a line graph, for three bars that you will add after the first run.

1. Wait for `finished warmup` in the console.
2. Choose **Disabled** in the simulator's **Robot State** window. It starts as Disconnected, and then no button does anything. (Set the Alliance Station before this. Afterward, you can only read it, until you go back to Disconnected.)
3. Press the driver's **Back**. It puts the robot on the mark and a piece between its rollers. The first time, the robot is on the mark already, so you see no jump. `Intake/State` goes to `HOLDING` as soon as you enable.
4. In Elastic, choose **First, Left, Right**.
5. Select **Autonomous** in the simulator. That enables it, too.
6. After the run, drag `Superstructure` > `Goal`, `Intake` > `State`, and `Auto` > `LastStep` into the line graph's **Discrete Fields**. The first and the last one do not exist in the log before something has asked for a goal. The `LastStep` bar may show only its last value now. It fills in during your next run.

Do not look at everything at once. Run it three times (Disabled, Back, then Autonomous), and watch one thing each time:

- **The ghost.** Is it slow when the orange sticks are high?
- **The sticks.** When does the arm swing out? In our simulator, it is at `HIGH` just before the robot stops.
- **The bars.** `Auto/LastStep` should read `Fold Up`, `Raise`, `Score`, `Reach Down`, `Grab`, `Fold Up`, `Raise`, `Score`. `Grab` is so thin that you have to zoom in. The piece was in before the path ended, so there was nothing left to do.

`PretendGame/Score` should be **2**.

Compare the bars with your timeline from Section 36.2:

| Moment | On paper | Our simulator |
|---|---|---|
| Raise starts | 1.4 s | 1.5 s |
| Robot stops at the bin | 3.5 s | 3.5 s |
| First point | about 3.6 s | 3.6 s |
| Second point | 10.6 s | 10.6 s |
| Folded up again | 12.8 s | 12.8 s |

They match this well because we moved the markers and corrected the paper after our first runs. Yours will not match at first, and the differences are the interesting part. Which step took longer than you thought?

### Now take the piece away

A robot from the other alliance bumps the left piece out of the way. In the simulator, you can do that in `PretendGame.setUp`: put `//` in front of the line that adds `LEFT_PIECE`, and run it again.

The robot drives to the place, reaches down, and pulls for one second. Nothing. Then it folds up and drives back, and its elevator stays **down**, because there is nothing to score. It arrives at 11.5 seconds, with one point, ready for teleop.

That is not a great routine, but it is a **safe** one. The robot does nothing silly when its plan falls apart. Put the line back.

Commit: `Ch36: Routines that make as many trips as there is time for`.

---

## 36.8 Tests: Seven More

A whole routine takes 15 seconds to watch. You will change a path, a gain, or an arm angle fifty times this season, and nobody will watch all the routines on both alliances after every change. The tests will, in about a second.

### A drawer that somebody else locked

One surprise first, because it fooled us. Our first version of these tests was green when we ran one test alone, and red when we ran them all. The robot drove its path, and the elevator did not move.

You know that kind of trouble from Chapter 32: something is `static`, and is left over from the last test. `AutoBuilder` was one, and `NamedCommands` was another. There is a third. PathPlanner reads each path file only **once** per program, and keeps the result in a private static map, together with the commands on its markers. In a real robot, that is fine, because there is one robot. In a test run, the second robot gets a path whose `Raise` belongs to the **first** robot. The marker works perfectly. It raises an elevator that is no longer there.

PathPlanner has no method to empty that map. Java has a way to reach a private field of another class anyway. It is called **reflection**, and tools like JUnit are built on it. `PathCache.java`, next to your other tests:

```java
package frc.robot;

import com.pathplanner.lib.path.PathPlannerPath;
import java.lang.reflect.Field;
import java.util.Map;

/**
 * PathPlanner loads each path file only once per program, together with the commands on its event markers. In a
 * test run with many robots, the second robot would get the first robot's commands (Section 36.8).
 */
final class PathCache {
    private PathCache() {}

    /** Make PathPlanner read every path file again. It has no method for this, so we open its drawer ourselves. */
    static void clear() {
        try {
            Field drawer = PathPlannerPath.class.getDeclaredField("pathCache");
            drawer.setAccessible(true);
            ((Map<?, ?>) drawer.get(null)).clear();
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException("PathPlanner has changed inside. Look for its path cache again.", e);
        }
    }
}
```

`getDeclaredField` finds the field by its name, as text. The compiler cannot check that text. If the next version of PathPlanner renames the field, this compiles and then fails with the message at the bottom. That is the price, and it is why reflection has no place in robot code. In one small test helper with a clear message, it is a fair trade.

Call `PathCache.clear();` right after `NamedCommands.clearAll();` in the `tearDown()` of every test class that builds a `RobotContainer`: `AutoLightTest`, `PathFollowingTest`, and `PickUpTest`.

### The seven tests

`AutoRoutinesTest.java`, next to them:

```java
package frc.robot;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.pathplanner.lib.auto.AutoBuilder;
import com.pathplanner.lib.auto.NamedCommands;
import edu.wpi.first.hal.AllianceStationID;
import edu.wpi.first.hal.HAL;
import edu.wpi.first.math.geometry.Pose2d;
import edu.wpi.first.math.geometry.Rotation2d;
import edu.wpi.first.wpilibj.Filesystem;
import edu.wpi.first.wpilibj.simulation.DriverStationSim;
import edu.wpi.first.wpilibj.simulation.RoboRioSim;
import edu.wpi.first.wpilibj.simulation.SimHooks;
import edu.wpi.first.wpilibj2.command.Command;
import edu.wpi.first.wpilibj2.command.CommandScheduler;
import frc.robot.Constants.PracticeGame;
import frc.robot.Constants.RobotMode;
import frc.robot.commands.AutoRoutines.Side;
import frc.robot.subsystems.intake.Intake.State;
import frc.robot.superstructure.Goal;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Whole routines, played by the simulated robot in the simulated practice game (Section 36.8). */
class AutoRoutinesTest {
    private static final double LOOP_SECONDS = 0.02;
    // The paths ask for 0.5 while the robot is tall. A little more, because a robot never follows a path perfectly.
    private static final double SLOW_METERS_PER_SECOND = 0.55;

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
        AutoBuilder.resetForTesting();
        NamedCommands.clearAll();
        PathCache.clear();
        DriverStationSim.resetData();
        DriverStationSim.notifyNewData();
        RoboRioSim.resetData();
        SimHooks.resumeTiming();
    }

    @Test
    void everyNameInTheFilesHasACommand() throws IOException {
        new RobotContainer(RobotMode.SIM);
        Path folder = Filesystem.getDeployDirectory().toPath().resolve("pathplanner");
        Pattern namedCommand = Pattern.compile("\"named\",\\s*\"data\":\\s*\\{\\s*\"name\":\\s*\"([^\"]*)\"");

        int found = 0;
        for (Path file : filesIn(folder)) {
            Matcher names = namedCommand.matcher(Files.readString(file));
            while (names.find()) {
                found++;
                assertTrue(NamedCommands.hasCommand(names.group(1)), names.group(1) + " in " + file.getFileName());
            }
        }
        assertTrue(found > 0, "no names at all? Then this test is looking in the wrong place");
    }

    @Test
    void theFirstPieceGoesIntoTheBin() {
        RobotContainer robotContainer = loadedRobot();

        play(robotContainer.getAutoRoutines().firstPieceThen(), 7.0);

        assertEquals(1, robotContainer.getPretendGame().getScore());
        assertTrue(robotContainer.getSuperstructure().isAt(Goal.STOW));
        assertEquals(State.EMPTY, robotContainer.getIntake().getState());
    }

    @Test
    void inFifteenSecondsItScoresTwoAndFoldsUp() {
        RobotContainer robotContainer = loadedRobot();
        Command routine = robotContainer.getAutoRoutines().firstPieceThen(Side.LEFT, Side.RIGHT);

        play(routine, PracticeGame.AUTO_SECONDS);

        assertEquals(2, robotContainer.getPretendGame().getScore());
        // No time for a second trip, so it did not start one.
        assertTrue(robotContainer.getSuperstructure().isAt(Goal.STOW));
        assertTrue(routine.isScheduled(), "it should be holding still now");
    }

    @Test
    void aStolenPieceDoesNotStopTheRoutine() {
        RobotContainer robotContainer = loadedRobot();
        robotContainer.getPretendGame().removePieceNear(PracticeGame.LEFT_PIECE);

        play(robotContainer.getAutoRoutines().firstPieceThen(Side.LEFT), 7.0);
        for (double seconds = 7.0; seconds < PracticeGame.AUTO_SECONDS; seconds += LOOP_SECONDS) {
            oneLoop();
            assertFalse(robotContainer.getSuperstructure().isTall(), "nothing to score, so no reason to go up");
        }

        assertEquals(1, robotContainer.getPretendGame().getScore());
        assertTrue(robotContainer.getSuperstructure().isAt(Goal.STOW));
        // Back at the bin, ready for the drivers.
        assertEquals(10.11, robotContainer.getPretendRobot().getTruePose().getX(), 0.05);
    }

    @Test
    void whileItIsTallItDrivesSlowly() {
        RobotContainer robotContainer = loadedRobot();
        CommandScheduler.getInstance().schedule(robotContainer.getAutoRoutines().firstPieceThen(Side.LEFT));

        Pose2d last = robotContainer.getPretendRobot().getTruePose();
        for (double seconds = 0.0; seconds < PracticeGame.AUTO_SECONDS; seconds += LOOP_SECONDS) {
            oneLoop();
            Pose2d now = robotContainer.getPretendRobot().getTruePose();
            double speed = now.getTranslation().getDistance(last.getTranslation()) / LOOP_SECONDS;
            last = now;
            if (robotContainer.getSuperstructure().isTall()) {
                assertTrue(speed < SLOW_METERS_PER_SECOND, speed + " m/s while tall, after " + seconds + " s");
            }
        }
    }

    @Test
    void onRedItPlaysTheSameGame() {
        DriverStationSim.setAllianceStationId(AllianceStationID.Red1);
        DriverStationSim.notifyNewData();
        RobotContainer robotContainer = loadedRobot();
        robotContainer.getPretendRobot().placeAt(new Pose2d(8.54, 4.07, Rotation2d.k180deg));
        robotContainer.getPretendGame().setUp(true);

        play(robotContainer.getAutoRoutines().firstPieceThen(Side.RIGHT), PracticeGame.AUTO_SECONDS);

        assertEquals(2, robotContainer.getPretendGame().getScore());
    }

    @Test
    void whenItIsCancelledOnTheWayUpItKeepsItsPiece() {
        RobotContainer robotContainer = loadedRobot();
        Command routine = robotContainer.getAutoRoutines().firstPieceThen(Side.LEFT);
        play(routine, 2.6);
        assertFalse(robotContainer.getSuperstructure().isAt(Goal.STOW), "it should be on its way up");

        routine.cancel();   // what teleopInit() does
        for (double seconds = 0.0; seconds < 3.0; seconds += LOOP_SECONDS) {
            oneLoop();
        }

        assertEquals(State.HOLDING, robotContainer.getIntake().getState());
        assertEquals(0, robotContainer.getPretendGame().getScore());
    }

    /** A simulated robot on the tape mark with a piece in its rollers, after its first loop. */
    private static RobotContainer loadedRobot() {
        RobotContainer robotContainer = new RobotContainer(RobotMode.SIM);
        robotContainer.getPretendGame().loadRobot();
        CommandScheduler.getInstance().run();
        return robotContainer;
    }

    private static void play(Command routine, double seconds) {
        CommandScheduler.getInstance().schedule(routine);
        for (double time = 0.0; time < seconds; time += LOOP_SECONDS) {
            oneLoop();
        }
    }

    private static void oneLoop() {
        CommandScheduler.getInstance().run();
        SimHooks.stepTiming(LOOP_SECONDS);
    }

    /** Every path and every auto. */
    private static List<Path> filesIn(Path folder) throws IOException {
        try (Stream<Path> files = Files.walk(folder)) {
            return files.filter(file -> file.toString().matches(".*\\.(path|auto)")).toList();
        }
    }
}
```

- **`everyNameInTheFilesHasACommand`** reads the path and auto files as plain text, and finds every named command with a **regular expression**: a pattern for text. You do not have to be able to write one. Somebody types `Fold up` with a small `u` in the app, and PathPlanner only prints a warning that nobody reads. This test is red until it is fixed.
- **`theFirstPieceGoesIntoTheBin`** and **`inFifteenSecondsItScoresTwoAndFoldsUp`** play the game, and look at the score.
- **`aStolenPieceDoesNotStopTheRoutine`** is the failure you just watched.
- **`whileItIsTallItDrivesSlowly`** is Section 36.3's rule. It measures the robot's true speed in every loop. Our first version averaged over a tenth of a second and allowed 0.6, and it missed the moment that you read about in Section 36.6. If somebody moves a marker or a zone, this is the test that notices.
- **`onRedItPlaysTheSameGame`** plays on the other side of the field, to the mirrored piece. Flipped and mirrored.
- **`whenItIsCancelledOnTheWayUpItKeepsItsPiece`** stops the routine at a bad moment. That is what `teleopInit()` does. The default commands take over, and the piece stays in.

**100 tests, all green.** Commit: `Ch36: Tests that play whole routines`.

### Make them fail

Break each of these, see which test notices, and put it back:

1. In `AutoRoutines`, take `.withTimeout(GRAB_SECONDS)` off `Grab`.
2. Take `.onlyIf(intake::hasPiece)` off `Raise`.
3. Let `hasTimeForATrip()` return `true`, always.
4. In the app, move `Raise` on `Mark To Goal` from 0.45 to 0.1.
5. In the app, rename the command `Grab` in `One Trip` to `Grabb`.
6. In `AutoRoutinesTest`, delete `PathCache.clear();`, and in the other test classes, too.
7. In `score()`, take `.onlyIf(() -> superstructure.isAt(Goal.HIGH))` off the eject.

Numbers 1 to 5 turn exactly one test red each. Number 6 turns several red, and which ones depends on the order in which they run. Number 7 turns **none** red. In our simulator, the elevator always arrives, so the question is always answered with yes. What would a test for it need? (A pretend elevator that gets stuck. That is Practice 6.)

Push, and open a pull request from `auto-routines` into `main`. The reviewer checks: every step between the paths has a timeout; every path that begins or ends at `HIGH` has a slow zone there; `First Piece` resets the odometry, and `One Trip` does not; every routine on the menu ends folded up; "Sit Still" is still the default; `AUTO_SECONDS` comes from the game's rules; and GitHub is green.

---

## 36.9 On the Real Robot

This section has not been tried on a real robot. The routines have run in our simulator and nowhere else. Where your robot disagrees with the book, believe the robot.

> **Rules for a robot that drives and swings by itself**
>
> 1. All rules from Sections 32.9 and 35.13 hold at once. The safety person has a finger on the space bar **before** the enable, and keeps it there.
> 2. **The taped area is bigger.** The arm reaches 0.56 meters ahead of the joint, and the robot turns while it is out. Add a full meter on every side of the route.
> 3. **Nobody reaches for a piece** that the robot missed, a wobbling bin, or a jammed intake while the robot is enabled. Disable first. Then remember that the elevator may come down.
> 4. Nobody stands behind the bin. Until today, something always stopped the robot before it got there.
> 5. Do the steps in this order, and do not skip one because the one before went well.

### Step 1: Before you start

These must be done, with names on the fact sheet. If one is missing, stop here, and do it first:

- Every number in the drivetrain table (Section 35.2), and PathPlanner's settings to match. A competition robot is not 15 kilograms.
- Straight Out, and Out And Back, on **this** robot (Section 32.9).
- All goals checked with a tape, and picking up by hand on the operator's button (Section 35.13).
- The camera, checked against a tape (Section 34.9).

### Step 2: Build the field

Tag 4 on its wall, and the mark on the floor, as in Section 34.9. Measure from the mark: the bin's middle is 2.60 meters ahead and 4 centimeters to the left. The left piece is 0.90 ahead and 1.65 to the left. The right piece is 0.90 ahead and 1.58 to the right. The bin must be lower than your intake at `HIGH`, and soft. Tape the outline of everything, so that you can put it back in the same place.

### Step 3: On blocks, with the arm free

Wheels in the air, nothing within reach of the arm, a piece in the rollers. Choose **First Piece**. Point, say what it will do, "Enabling!"

The wheels turn, the elevator goes up **while** they turn, and the rollers let go. Look for the order, not for the place. Then stop with the space bar in the middle of the lift, on purpose. Everybody should see once what this robot does when it is disabled halfway up.

### Step 4: Without a piece

On the floor, on the mark, rollers **empty**, no bin. **First Piece** again. With no piece, `Raise` and `Score` do nothing, so this is only a drive with the arm folded. Does it stop where the bin will be? Measure, three times.

### Step 5: The first piece

Now with the piece, and still no bin. Watch the lift. Is the robot slow when it is tall? Does it rock when it stops? If it does, make the zone longer or slower, and move `Raise` later. Then put the bin there.

Do not go on until it has worked **five times in a row**.

### Step 6: One trip

For the first run, use the menu's **First, Left, Right**, and take the pieces **away**. The robot should drive to an empty place, try for a second, and come home. If its arm touches the floor hard, or it stops in the wrong place, you want to find that out before there is something to hit. Then put the piece there.

Fill in this table. The last column is the one to work on:

| Run | First piece in? | Second piece picked up? | Second piece in? | Clock at the last point | What went wrong |
|---|---|---|---|---|---|
| 1 | | | | | |
| 2 | | | | | |
| 3 | | | | | |
| 4 | | | | | |
| 5 | | | | | |

Now measure your own trip in the log, from one `Score` to the next, and add the time for folding up. Put it into `TRIP_SECONDS`, with half a second on top.

### When something looks wrong

| What you see | What it usually means |
|---|---|
| It drives, but the mechanisms do nothing | The names do not match, or they were registered too late. Look for PathPlanner's warning in the console. Or it has no piece: check `BeamBroken` |
| It waits in front of the bin | `Raise` starts too late, or your elevator is slower than ours. Read `Auto/LastStep` against `Superstructure/Goal` |
| It is up early, and rocks | `Raise` starts too early, or the zone is too short |
| It never lets go | `isAt(Goal.HIGH)` is not true. One of the two mechanisms stops outside its tolerance (Section 35.13, Step 7) |
| It pushes the piece away instead of taking it | The arm comes down on it or too late. End the path farther back, and look at when `FLOOR` is reached |
| It stops a hand's width beside the piece, every time | The same mistake every time: the piece, the path, or the tag is not where the numbers say |
| It stops beside the piece, on a different side each time | Wheels that slip, or a pose that jumps. Section 34.9 |
| It works in the shop, and not at the event | Different carpet, different light on the tags, or a different place on the starting line. In that order, ask the last one first |

---

## 36.10 From the Practice Game to Your Season

In January, there is a new game, and the practice game has done its job. Here is what stays, and what you replace:

| Stays | Replace it |
|---|---|
| `Superstructure`, the five names, and the rule "markers start, steps finish" | `Goal`'s heights and angles |
| `AutoRoutines`, the clock, and the menu | `PracticeGame`'s places and `AUTO_SECONDS`, from the manual |
| The tests' questions | The paths, and what counts as a point in `PretendGame` |
| Flipping for red | Check whether this year's field turns or mirrors. PathPlanner's new version for the season knows |

Three things are new on a real field.

**Where you start is a decision.** You share the starting line with two partners. Most teams have a routine for each place: left, middle, right. Reset Odometry believes whatever you tell it, so the drive team must put the robot where the **routine** says, and not where there is room.

**You are not alone.** Two routines that both want the same piece will crash. Agree with your partners before every match, and always have one routine that stays out of everybody's way. `First Piece`, or even "Sit Still," is sometimes the best thing you can do for your alliance.

**A sure point beats a possible three.** Suppose that each step of your routine works 95 times out of 100. That sounds good. The first piece is 2 steps: drive, and score. A trip is 4: drive, grab, drive, and score.

| Routine | Steps | All of them work |
|---|---|---|
| First piece | 2 | 0.95 × 0.95 = 90% |
| One trip more | 6 | 0.95 to the power of 6 = 74% |
| Two trips more | 10 | 0.95 to the power of 10 = 60% |

With 99 out of 100 for each step, the last row becomes 90%. So the way to a three-piece routine is not to draw the third piece. It is to make the first two boring. That is also why the routine in this chapter keeps its points when a later step fails.

---

## 36.11 What You Built

- **A practice game** with a score, on paper, on the floor, and in the simulator.
- **A timeline** that you made before you drew anything, and that turned out to be right.
- **Five named commands**, sorted into the ones that start and the ones that finish.
- **Three paths** that know when the robot is tall.
- **One method** that builds every routine on the menu.
- **A robot that can fail politely**: no piece, no time, or no elevator, and it still ends folded up.
- **One hundred tests**, seven of which play a whole match opening.

> **What comes next**
>
> All of your mechanisms so far have been motors that can stop anywhere. The next one cannot. It has exactly two places to be, it gets there in a blink, and it runs on air.

---

## Chapter Summary

> **What you learned in Chapter 36**
>
> * Plan a routine on **paper** first. Write down how long each step takes, and look for the steps that wait for each other.
> * Do things **at the same time** where nothing forces them to take turns. In our game, that is worth a second piece.
> * An auto **owns** every subsystem that it touches, from start to end. A marker's command is cut off when its path ends. A command that ends leaves its motors on.
> * **Markers start things. Steps finish them.** That is easy when the superstructure decides again in every loop.
> * Count backward to place a marker. Too late costs a moment, and too early costs balance. **Constraint zones** keep a tall robot slow.
> * Give every step a **way out**, and ask before you begin: is there a piece? Is there time?
> * Draw one side, and let PathPlanner **mirror** it. Flipping is for the alliance. Mirroring is for the plan.
> * Five steps that work 95% of the time do not make a routine that works 95% of the time.
> * New Java: **varargs** (`Side... sides`), **streams** (`filter`, `map`, `anyMatch`, `toArray`), and `Predicate<T>`. In passing: reflection, and what it costs.

---

## Exercises

### Practice

**1. Another game on paper.** A robot drives 3.0 meters to a goal at `LOW` (0.30 meters high, arm at 35 degrees), at 1.0 meter per second and 1.0 meter per second squared. Ignore slow zones. The first row is done.

| Question | Answer |
|---|---|
| How long is the drive? | 3.0 + 1.0 = 4.0 s |
| How long does the elevator take to 0.30 m? | |
| How long does the arm take after that, from 90 to 35 degrees? | |
| When must `Raise` start, at the latest? | |
| How much faster is it than going up after the drive? | |
| Is the robot ever "tall" on this trip? | |

**2. Marker or step?** For each one, say whether you would put it on a path as a marker, between the paths as a step, or both, and why:

1. Spin up a shooter's wheel to its speed
2. Shoot
3. Turn on a light while the robot is collecting
4. Bring the arm in after a piece was picked up
5. Wait for a partner to get out of the way

**3. What happens?** In each case, start from the finished code, and say what the robot does. Do not run it until you have an answer.

1. `Score` is deleted from `First Piece` in the app.
2. `Fold Up` is deleted from `Piece To Goal`, and there was a piece.
3. The piece falls out of the rollers halfway back to the bin.
4. The beam break's cable comes off before the match. (In Section 35.13, Step 2, you wrote down what the program believes then.)

**4. Twenty seconds.** Your season's autonomous lasts 20 seconds. Change `AUTO_SECONDS`. Before you run the tests, work out from Section 36.7's numbers whether the second trip starts, and how much time it has to spare. Then run them. One test turns red. Is the code wrong, or the test? Fix the right one. Would you trust this routine at an event?

**5. Dots and belts.** In a class of your own, write and test three small methods:

1. `average(double... numbers)`, which returns 0 when there are none
2. `pathNames(List<String> files)`, which takes `"Mark To Goal.path"` and `"One Trip.auto"`, and returns only the paths, without the ending
3. `tooSlow(List<Double> seconds, double limit)`, which counts how many runs took longer than the limit

Use a stream for at least the last two.

**6. A stuck elevator.** Number 7 of "Make them fail" found a hole in our tests. Describe a test that would close it. What would the pretend elevator have to do? Which class would you change, and what should the score be at the end? Writing it is optional, and harder than it looks.

### Build (Competition Bot)

Score two pieces with nobody at the sticks.

1. Draw your own timeline of the practice game, with two rows, wheels and mechanisms (Section 36.2). Keep it for step 6.
2. On branch `auto-routines`: the practice game, streams and all (Section 36.4). Still **93 tests**.
3. `AutoRoutines` with five names (Section 36.5).
4. Three paths with markers and slow zones, and two autos (Section 36.6).
5. `firstPieceThen`, the clock, and the menu (Section 36.7).
6. Watch it in the simulator, and compare it with your timeline. Then take a piece away, and watch again.
7. Seven tests, **100 in all** (Section 36.8).
8. Open the pull request, have it reviewed against Section 36.8's checklist, wait for green, and merge.
9. On the robot, if you have one: Section 36.9, Steps 1 to 6, in that order.

When you can take away any piece, press the space bar at any moment, or change the alliance, and the robot still does something sensible, you are done.

> **Checkpoint**
>
> Stuck, or did the build stop working and you cannot find why? Ask your mentor for the **Chapter 36 checkpoint**: a known-good copy of the project at the end of this chapter. Do not copy it over your work. Compare it with yours, file by file (in VS Code, right-click a file and choose **Select for Compare**, then right-click yours and choose **Compare with Selected**), find the difference, and fix your own code. Then commit as usual. The game and the robot in the checkpoint are examples.

### Reflect

Answer in 2 to 3 sentences each, and add your answers to `reflections.md`:

1. "Markers start things. Steps finish them." What goes wrong if you use only markers? What goes wrong if you use only steps?
2. Asking for `HIGH` twice is harmless. Which decision from Chapter 35 made it so? Name a kind of command that would **not** be harmless to start twice.
3. The robot does not start a trip that it cannot finish. When could it still be right to start one?
4. Why does `One Trip` not reset the odometry? What would you see in the log if it did?
5. You changed two old tests in Section 36.4. How do you explain to a reviewer that this was not cheating?
6. Making the elevator twice as fast would barely help this routine. How can you tell from the timeline? What **would** help?

If any answer feels shaky, re-read Sections 36.2, 36.3, and 36.7.

### Git

On the `auto-routines` branch, one commit per idea:

```bash
git add .
git commit -m "Ch36: A practice game for the simulator"
git add .
git commit -m "Ch36: Named commands for picking up and scoring"
git add .
git commit -m "Ch36: Paths with markers and slow zones, and two autos"
git add .
git commit -m "Ch36: Routines that make as many trips as there is time for"
git add .
git commit -m "Ch36: Tests that play whole routines"
git push -u origin auto-routines
```

Then answer a question that you will hear at every event: **"What changed in the auto since it last worked?"** Git can show the history of one folder only:

```bash
git log --oneline -- src/main/deploy/pathplanner
git diff HEAD~3 -- src/main/deploy/pathplanner
```

The two dashes say "what comes now is a path, not a branch." Which of your commits touched the paths? After the merge, mark the version that works, the way you did for the Mini Swerve:

```bash
git checkout main
git pull
git tag -a two-piece-auto -m "Scores two pieces in the simulator"
git push origin two-piece-auto
```

Write into the message only what is true. If it has never run on a robot, say so.

### Collab: Two Hands on One Path

Two people changing the same path is the merge conflict that Git is worst at.

1. **Both** make a branch from the same `main`. Person A moves the piece's end point in `Goal To Piece` to (8.90, 5.00). Person B moves it to (8.80, 5.10). Both save, look at how many files changed, commit, and push.
2. Merge A's branch into `main`. Then merge `main` into B's branch. Look at the conflict in the `.path` file. Could you fix it by hand? Would you **know** that it was right?
3. Do not try. Talk, decide on one place, and take one side's files whole:

   ```bash
   git checkout --theirs -- src/main/deploy/pathplanner
   git add src/main/deploy/pathplanner
   git commit
   ```

   While you merge `main` into your branch, `--theirs` is what comes from `main`, and `--ours` is your own. Then open the app, make the change that you agreed on, and commit it.
4. Run the tests. Which one tells you whether the new place still works?
5. Write a rule into `CONTRIBUTING.md`: who may change paths, and how the others find out.

Undo the changes afterward, or your tests will not match the book's.

### Explore

- **Straight from piece to piece.** When the left piece is missing, our robot drives home with empty hands. Draw a path from the left place directly to the right one, and use it only if `Grab` found nothing. How much time does it save? Does it fit into 15 seconds?
- **Let the camera finish.** `AlignToTag` stops the robot within 2 centimeters. Register it as a step before `Score`. What does it cost in time? Look at `ErrorMeters` first: do you need it?
- **A different timeline.** PathPlanner paths can end with a speed that is not zero. When could the robot start the next path without stopping? Which of our stops could go away?
- **Choreo** is another tool for drawing paths. It looks for the fastest way that your motors can manage. PathPlanner can follow its paths. What does it need to know about your robot that PathPlanner does not?
- **Watch the first 20 seconds.** Find a match from a championship final, and play its autonomous at quarter speed. Draw a timeline for one robot, with one row for each mechanism. Where does it overlap things that yours does one after another?

---

> **Additional Resources**
>
> * **PathPlanner: Editing Paths & Autos**: [pathplanner.dev](https://pathplanner.dev/gui-editing-paths-and-autos.html) event markers, constraint zones, and linked waypoints, with what happens to a marker's command at the end of a path
> * **PathPlanner: Named Commands**: [pathplanner.dev](https://pathplanner.dev/pplib-named-commands.html) when to register them, and why the order matters
> * **PathPlanner: Triggers**: [pathplanner.dev](https://pathplanner.dev/pplib-triggers.html) the other way to use markers, and its warning about requirements
> * **WPILib: Command Compositions**: [docs.wpilib.org](https://docs.wpilib.org/en/stable/docs/software/commandbased/command-compositions.html) sequences, deadlines, timeouts, and the rule that a group requires everything its parts require
> * **Dev.java: The Stream API**: [dev.java](https://dev.java/learn/api/streams) much more about conveyor belts, with small examples
> * **Dev.java: Calling Methods and Constructors**: [dev.java](https://dev.java/learn/classes-objects/calling-methods-constructors/) look for "Arbitrary Number of Arguments"
> * **AdvantageScope: 2D Field**: [docs.advantagescope.org](https://docs.advantagescope.org/tab-reference/2d-field) robots, ghosts, and arrows on the field
> * **Choreo**: [choreo.autos](https://choreo.autos/) the path planner from Explore, which looks for the fastest way

---

*Next up, Chapter 37: Pneumatics and Solenoids. Everything you have moved so far had a motor on it. Next, you move something with compressed air.*

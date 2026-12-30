# Appendix: Tuning and Troubleshooting Guide

Something is wrong with your robot, and you want it fixed. You are in the right place.

Most chapters of this book end their robot work with a small table of things that go wrong. Those tables help when you know which chapter to open. This appendix is for when you do not. Find what you **see**, try the first check, and follow the link if you need the whole story.

You do not need to read it from top to bottom. Start with the five questions below, and then jump:

- [It will not build](#it-will-not-build)
- [It will not connect, deploy, or stay running](#it-will-not-connect-deploy-or-stay-running)
- [Nothing moves](#nothing-moves)
- ["My command never ran"](#my-command-never-ran)
- [It moves the wrong way](#it-moves-the-wrong-way)
- [It drives, but not where it should](#it-drives-but-not-where-it-should)
- [The autonomous goes wrong](#the-autonomous-goes-wrong)
- [The camera](#the-camera)
- [The elevator, the arm, and the intake](#the-elevator-the-arm-and-the-intake)
- [The air](#the-air)
- [Dashboards, logs, and slow loops](#dashboards-logs-and-slow-loops)
- [It worked yesterday](#it-worked-yesterday)
- [Git says no](#git-says-no)
- [Tuning: what to change, and in what order](#tuning-what-to-change-and-in-what-order)
- [Asking for help](#asking-for-help)

> **Stop the robot first**
>
> If a robot does something you did not expect, disable it, and think afterward. In the Driver Station, **Enter** disables, and the **space bar** is the emergency stop. On a competition field, those keys do nothing: use the big **E-Stop** button. An XRP that runs from the Simulation GUI stops when you click **Disabled** or close the window. Before hands go near a roboRIO robot, it is disabled, and someone has said so out loud. All the rules are in [Section 27.3](../section-6-mini-swerve/27-from-xrp-to-roborio.md#273-working-safely-on-a-robot-that-can-hurt-you).

---

## Five Questions Before You Change Any Code

1. **What does the message say?** Read the first error, not the last one. For a crash, find the first line that says `frc.robot`. ([Section 10.3](../section-2-driving-sensing/10-debugging-error-messages-and-git-archaeology.md#103-compile-errors-reading-what-the-compiler-tells-you), [Section 10.4](../section-2-driving-sensing/10-debugging-error-messages-and-git-archaeology.md#104-runtime-errors-exceptions-and-the-call-stack))
2. **Is it the code at all?** A loose cable, a tired battery, and the wrong Wi-Fi network all look like bugs. ([Section 10.6](../section-2-driving-sensing/10-debugging-error-messages-and-git-archaeology.md#is-it-the-code-the-robot-or-the-battery))
3. **Is the robot running the code you are looking at?** Did you save, build, and start it again, or deploy? Are you on the right branch?
4. **What changed since it last worked?** `git status`, `git diff`, and `git log --oneline` know. ([Section 10.8](../section-2-driving-sensing/10-debugging-error-messages-and-git-archaeology.md#108-git-archaeology-digging-through-history))
5. **Does it happen in the simulator too?** If it does, the bug is in the logic, and you can hunt it at your desk. If it does not, look at wiring, signs, and measured numbers. ([Section 18.6](../section-3-autonomous-control/18-simulating-the-xrp.md#186-sim-versus-real-what-the-simulator-cannot-see))

Then change **one** thing, and try again. If you change two things and it works, you do not know why.

---

## It Will Not Build

Fix the first error first. One missing brace can cause ten errors below it.

| What you see | Check first | Read |
|---|---|---|
| `';' expected` | The end of that line, or of the line above it | [Section 10.3](../section-2-driving-sensing/10-debugging-error-messages-and-git-archaeology.md#the-errors-you-will-see-most) |
| `cannot find symbol` | Spelling, capital letters, and a missing `import` | [Section 10.3](../section-2-driving-sensing/10-debugging-error-messages-and-git-archaeology.md#the-errors-you-will-see-most) |
| `reached end of file while parsing` | A missing `}` | [Section 10.3](../section-2-driving-sensing/10-debugging-error-messages-and-git-archaeology.md#the-errors-you-will-see-most) |
| `class, interface, enum, or record expected` | One `}` too many | [Section 10.3](../section-2-driving-sensing/10-debugging-error-messages-and-git-archaeology.md#the-errors-you-will-see-most) |
| `possible lossy conversion from double to int` | A `double` going into an `int` | [Section 10.3](../section-2-driving-sensing/10-debugging-error-messages-and-git-archaeology.md#the-errors-you-will-see-most) |
| `might not have been initialized` | A `final` field that the constructor never fills | [Section 10.3](../section-2-driving-sensing/10-debugging-error-messages-and-git-archaeology.md#the-errors-you-will-see-most) |
| `illegal forward reference` | The line uses something that is declared below it, or created later in the constructor | [Section 19.7](../section-4-command-based/19-why-command-based.md#197-your-first-commands) |
| `...InputsAutoLogged` cannot be found | Build once. The class is written during the build | [Section 17.4](../section-3-autonomous-control/17-advantagekit-and-the-io-layer.md#174-the-drivetrain-io-layer) |
| `the switch expression does not cover all possible input values` | One state has no `case` | [Section 22.9](../section-4-command-based/22-state-machines.md#the-simulated-explorer) |
| `package org.junit.jupiter.api does not exist` | The test is in `src/main` instead of `src/test`, or the JUnit lines are missing from `build.gradle` | [Section 23.2](../section-4-command-based/23-unit-testing-robot-code.md#232-your-first-test) |
| A test passes alone, but fails with the others | What the earlier test left behind: `cancelAll()` and `unregisterAllSubsystems()` | [Section 23.7](../section-4-command-based/23-unit-testing-robot-code.md#237-simulation-tests-commands-on-a-simulated-clock) |
| It builds on your laptop, but not on GitHub | A file that was never committed. Look at `git status` | [Section 23.9](../section-4-command-based/23-unit-testing-robot-code.md#239-a-robot-that-checks-every-push-github-actions) |

---

## It Will Not Connect, Deploy, or Stay Running

| What you see | Check first | Read |
|---|---|---|
| The XRP does not answer | The XRP is on, and your laptop is on the **XRP's** Wi-Fi | [Section 2.8](../section-1-foundations/02-setting-up-your-environment.md#28-verifying-everything-works) |
| The deploy cannot find the roboRIO | It is still starting up, the cable, or the team number | [Section 27.7](../section-6-mini-swerve/27-from-xrp-to-roborio.md#when-a-deploy-fails) |
| `Invalid RoboRIO Image Version!` | The roboRIO has the image of another year. Ask a mentor to update it | [Section 27.4](../section-6-mini-swerve/27-from-xrp-to-roborio.md#274-getting-the-roborio-ready) |
| **Communications** is red in the Driver Station | The team number, and the laptop's Wi-Fi while you use USB | [Section 27.7](../section-6-mini-swerve/27-from-xrp-to-roborio.md#when-a-deploy-fails) |
| `BUILD SUCCESSFUL`, but **Robot Code** stays red | The program crashed while starting. The stack trace is in RioLog | [Section 27.10](../section-6-mini-swerve/27-from-xrp-to-roborio.md#2710-new-java-when-code-throws-on-a-real-robot) |
| `NullPointerException` | A field that is used before anyone gave it an object | [Section 10.5](../section-2-driving-sensing/10-debugging-error-messages-and-git-archaeology.md#105-null-the-object-that-is-not-there) |
| `NullPointerException` in `configureBindings()` | It is called before the things that it uses are created | [Section 21.8](../section-4-command-based/21-button-bindings-robotcontainer-and-command-groups.md#the-simulated-explorer) |
| `already allocated` | Two objects use the same channel. Is something created twice? | [Section 10.4](../section-2-driving-sensing/10-debugging-error-messages-and-git-archaeology.md#exceptions-you-will-meet-on-the-xrp) |
| `Default commands must require their subsystem!` | `addRequirements(...)` is missing in that command | [Section 20.7](../section-4-command-based/20-subsystems-and-commands-on-the-xrp.md#207-the-default-command-drivewithsticks) |
| `Commands that have been composed may not be added to another composition...` | One command object is used in two places. Make a fresh one with a factory method | [Section 21.4](../section-4-command-based/21-button-bindings-robotcontainer-and-command-groups.md#214-new-java-objects-made-of-objects) |
| The robot stops dead for a moment and then lurches on | A brownout. Look at the battery voltage | [Section 27.8](../section-6-mini-swerve/27-from-xrp-to-roborio.md#when-the-battery-drops-too-far-brownout) |

---

## Nothing Moves

Go down this list in order. The first four take ten seconds each, and they are the answer most of the time.

1. **Is it enabled, and in the right mode?** Motor checks and SysId tests run only in **Test**.
2. **Does the controller reach the robot?** It must be in slot 0, and the numbers must change when you move a stick. ([Section 8.2](../section-2-driving-sensing/08-controller-input-and-teleop-drive.md#82-meet-the-xbox-controller)) The operator's controller goes in slot 1. ([Section 35.11](../section-7-competition/35-mechanisms-and-subsystems.md#3511-two-machines-one-space))
3. **Is there an alert or an error?** Look at the alerts on the dashboard, and at the messages in the Driver Station or the terminal.
4. **Is the battery charged, and is the power on?** An XRP that runs on USB power drives weakly.
5. **Does the code ask for anything?** Look at the requested speed or volts. If it is zero, the problem is above the hardware: read the next section. If it is not zero, the problem is below: keep going in this table.

| What you see | Check first | Read |
|---|---|---|
| "... is not answering" | The CAN ID in the code, then power, then the CAN wires | [Section 28.10](../section-6-mini-swerve/28-can-bus-and-real-motor-controllers.md#when-a-real-device-goes-quiet) |
| A motor hums, but does not turn | Too few volts to beat friction, or something is stuck | [Section 28.9](../section-6-mini-swerve/28-can-bus-and-real-motor-controllers.md#when-the-check-goes-wrong) |
| It creeps, or moves in small bursts | The same thing. The volts that are needed just to start are called kS | [Section 16.2](../section-3-autonomous-control/16-sysid-characterization-on-the-xrp.md#162-what-it-takes-to-move-a-robot-ks-kv-and-ka) |
| It runs, but does nothing, right after you added an IO layer | A method that does not match the interface. Is `@Override` there? | [Section 17.4](../section-3-autonomous-control/17-advantagekit-and-the-io-layer.md#174-the-drivetrain-io-layer) |

---

## "My Command Never Ran"

You press the button, and nothing happens. There are six usual reasons. The quickest way to tell them apart is to look at the list of running commands: the **Scheduler** widget in Elastic ([Section 19.7](../section-4-command-based/19-why-command-based.md#197-your-first-commands)), or `Commands` in the log ([Section 25.4](../section-5-advantagekit-capstone/25-advantagescope-visualizing-and-replaying-logs.md#every-command-the-scheduler-runs-commands)).

| Reason | How you can tell | What to do |
|---|---|---|
| **The scheduler is not running** | Buttons do nothing. A command that your code schedules may start, but it never ends | `CommandScheduler.getInstance().run()` belongs in `robotPeriodic()`. [Section 19.7](../section-4-command-based/19-why-command-based.md#197-your-first-commands) |
| **The robot is disabled** | The command is not in the list, or it disappears when you disable | Enable the robot. Only a command that cannot move anything may use `.ignoringDisable(true)`. [Section 19.5](../section-4-command-based/19-why-command-based.md#195-the-scheduler-one-head-chef) |
| **Another command took its subsystem** | It appears for a moment, and then a different command is in the list | Two commands want the same subsystem, and the newer one wins. Find out what starts the other one. [Section 19.5](../section-4-command-based/19-why-command-based.md#requirements-one-command-per-subsystem) |
| **It is already part of a group** | An error with the words `have been composed` | Build a new command each time, with a factory method. [Section 21.4](../section-4-command-based/21-button-bindings-robotcontainer-and-command-groups.md#factory-methods-a-fresh-command-every-time) |
| **The button is not connected to it** | The list never changes when you press | Is the binding in `configureBindings()`, is that method called, and does `.and(...)` name the right mode? [Section 21.6](../section-4-command-based/21-button-bindings-robotcontainer-and-command-groups.md#216-triggers-buttons-that-start-commands) |
| **It ran, and finished at once** | It starts and ends in the same moment | Look at `isFinished()`: a missing `!`, or a tolerance so wide that the robot is "there" before it moves. [Section 20.9](../section-4-command-based/20-subsystems-and-commands-on-the-xrp.md#the-simulated-explorer) |

Three relatives of this bug:

- **It works once, and never again.** Something is set in the constructor that belongs in `initialize()`. ([Section 20.6](../section-4-command-based/20-subsystems-and-commands-on-the-xrp.md#206-remember-it-when-you-start-drivedistance-and-driveuntilline))
- **It never ends.** `isFinished()` never turns true. Is `calculate` called in every loop, and can the mechanism really get inside the tolerance? ([Section 20.9](../section-4-command-based/20-subsystems-and-commands-on-the-xrp.md#the-simulated-explorer))
- **The sticks are dead after autonomous.** The autonomous command still has the drivetrain. Cancel it in `teleopInit()`. ([Section 21.8](../section-4-command-based/21-button-bindings-robotcontainer-and-command-groups.md#the-simulated-explorer))

---

## It Moves the Wrong Way

Never fix a wrong direction with a negative gain. Find the one place where the sign is wrong, and fix it there. In this book, forward is positive, left is positive, and turning left (counterclockwise) is positive.

| What you see | Check first | Read |
|---|---|---|
| It drives **away** from the target | The sensor. Push the robot forward by hand: the distance must go up. Turn it left: the heading must go up | [Section 15.9](../section-3-autonomous-control/15-pid-control-making-the-robot-accurate.md#when-the-plot-looks-wrong) |
| The XRP turns right when it should turn left | The sign of the turn, and then that `tankDrive` gets left first | [Section 13.9](../section-3-autonomous-control/13-kinematics-how-movement-is-calculated.md#139-the-explorers-autonomous-in-real-units) |
| The wrong motor moves, or two at once | The CAN IDs, with Tuner X and **Blink** | [Section 28.9](../section-6-mini-swerve/28-can-bus-and-real-motor-controllers.md#when-the-check-goes-wrong) |
| A module **spins and never settles** | **Let go.** The steer motor and the CANcoder disagree about which way is positive | [Section 29.9](../section-6-mini-swerve/29-swerve-kinematics.md#the-kinematics-check) |
| One wheel pushes backward, or points 90 degrees off | That module's CANcoder offset | [Section 29.9](../section-6-mini-swerve/29-swerve-kinematics.md#the-kinematics-check) |
| Every module holds a wrong angle, firmly | The offsets are missing or changed. Compare with the fact sheet | [Section 33.9](../section-6-mini-swerve/33-sysid-on-the-mini-swerve.md#when-something-looks-wrong) |
| "Forward" on the stick brings the robot toward you | Line the robot up facing away from you, and press Start | [Section 30.9](../section-6-mini-swerve/30-swerve-teleop-and-field-oriented-drive.md#when-something-is-wrong) |
| It is backward only on the red alliance | The flip for red in `FieldDirections`. Run its tests | [Section 30.9](../section-6-mini-swerve/30-swerve-teleop-and-field-oriented-drive.md#when-something-is-wrong) |
| The arm runs to one end when you enable | **Disable.** The motor and the CANcoder disagree about "up" | [Section 35.13](../section-7-competition/35-mechanisms-and-subsystems.md#when-something-looks-wrong) |

---

## It Drives, but Not Where It Should

First find out who is wrong. If the robot's pose agrees with the tape measure, then the **driving** is wrong. If the pose disagrees with the tape, then the **belief** is wrong, and better driving cannot fix it.

| What you see | Check first | Read |
|---|---|---|
| The heading creeps while the robot stands still | It moved while the gyro was calibrating. Restart it, flat and still | [Section 9.4](../section-2-driving-sensing/09-all-the-xrp-sensors.md#94-the-gyro-which-way-am-i-facing) |
| The heading does not follow the robot | The gyro. Turn the robot by hand and watch the number. Is there an alert? | [Section 30.9](../section-6-mini-swerve/30-swerve-teleop-and-field-oriented-drive.md#when-something-is-wrong) |
| The distance is wrong by the same percentage every time | The wheel diameter or the gear ratio | [Section 29.3](../section-6-mini-swerve/29-swerve-kinematics.md#293-gear-ratios-from-motor-turns-to-wheel-meters) |
| The pose hardly moves while the robot drives | One wheel counts the wrong way, or one CANcoder offset is wrong | [Section 31.7](../section-6-mini-swerve/31-swerve-odometry-and-pose-estimation.md#step-1-signs-first) |
| Turning in place makes the pose wander | One module's angle, or its place in `DriveConstants` | [Section 31.7](../section-6-mini-swerve/31-swerve-odometry-and-pose-estimation.md#step-1-signs-first) |
| The pose is good at first, and drifts over the match | Normal. Wheels slip. This is why there is a camera | [Section 31.7](../section-6-mini-swerve/31-swerve-odometry-and-pose-estimation.md#317-on-the-floor-how-good-is-the-belief) |
| It curves while it drives and spins | A little is normal. A lot: is `discretize` in use? | [Section 30.7](../section-6-mini-swerve/30-swerve-teleop-and-field-oriented-drive.md#307-why-a-spinning-robot-drifts-discretize) |
| It stops a few degrees or centimeters short | Friction: kS first, and only then kP or a small kI | [Section 16.9](../section-3-autonomous-control/16-sysid-characterization-on-the-xrp.md#169-feedforward-plus-pid-check-retune-and-run) |
| It turns the long way around | `enableContinuousInput` on the XRP, `ContinuousWrap` in the Talon FX | [Section 15.7](../section-3-autonomous-control/15-pid-control-making-the-robot-accurate.md#angles-that-wrap-around-continuous-input), [Section 33.4](../section-6-mini-swerve/33-sysid-on-the-mini-swerve.md#the-short-way-around-again) |
| The drive is several times too strong or too weak | Meters and rotations got mixed up | [Section 33.9](../section-6-mini-swerve/33-sysid-on-the-mini-swerve.md#when-something-looks-wrong) |
| The robot moves a little with no hands on the controller | A stick rests outside the deadband | [Section 8.4](../section-2-driving-sensing/08-controller-input-and-teleop-drive.md#84-stick-drift-and-the-deadband) |

---

## The Autonomous Goes Wrong

| What you see | Check first | Read |
|---|---|---|
| Nothing happens | The chooser says `Sit Still`, or the Driver Station is not in Autonomous | [Section 32.9](../section-6-mini-swerve/32-path-following-with-pathplanner.md#when-something-looks-wrong) |
| It always runs the same routine | Pick the routine **before** you enable | [Section 24.6](../section-4-command-based/24-smartdashboard-shuffleboard-and-live-tuning.md#246-an-autonomous-chooser) |
| It skips through its steps | A step that finishes at once | [Section 20.9](../section-4-command-based/20-subsystems-and-commands-on-the-xrp.md#the-simulated-explorer) |
| It rushes off, or leaves in a wrong direction | **Stop it.** The alliance, the place on the floor, and whether the auto resets the odometry | [Section 32.9](../section-6-mini-swerve/32-path-following-with-pathplanner.md#when-something-looks-wrong) |
| It follows the path, and swings more and more | kP is too high | [Section 32.9](../section-6-mini-swerve/32-path-following-with-pathplanner.md#when-something-looks-wrong) |
| It lags behind the plan, and catches up at the end | The feedforward is too small. Measure it with SysId | [Section 33.7](../section-6-mini-swerve/33-sysid-on-the-mini-swerve.md#337-on-the-robot-eight-real-tests) |
| It drives, but the mechanisms do nothing | The names in PathPlanner and in the code are not the same | [Section 36.9](../section-7-competition/36-full-field-auto-routines.md#when-something-looks-wrong) |
| It waits in front of the goal, or arrives too early and rocks | The place of the `Raise` marker on the path | [Section 36.9](../section-7-competition/36-full-field-auto-routines.md#when-something-looks-wrong) |
| It never lets go of the piece | One mechanism stops outside its tolerance | [Section 35.13](../section-7-competition/35-mechanisms-and-subsystems.md#when-something-looks-wrong) |
| It misses by the same amount every time | A number: where the piece, the path, or the tag really is | [Section 36.9](../section-7-competition/36-full-field-auto-routines.md#when-something-looks-wrong) |
| It misses differently every time | Wheels that slip, or a pose that jumps | [Section 34.9](../section-6-mini-swerve/34-vision-apriltags-auto-align-and-pose-fusion.md#when-something-looks-wrong) |

---

## The Camera

| What you see | Check first | Read |
|---|---|---|
| "The camera is not answering," but its web page opens | Its name must be `limelight`, and its team number must be yours | [Section 34.9](../section-6-mini-swerve/34-vision-apriltags-auto-align-and-pose-fusion.md#when-something-looks-wrong) |
| The tag is in the picture, but it is not found | The pipeline type, the tag family, and the exposure | [Section 34.9](../section-6-mini-swerve/34-vision-apriltags-auto-align-and-pose-fusion.md#when-something-looks-wrong) |
| Every answer is thrown away | Read `Verdict`. It gives the reason | [Section 34.4](../section-6-mini-swerve/34-vision-apriltags-auto-align-and-pose-fusion.md#344-which-answers-to-believe) |
| The pose is far off to the side | The heading. Line up, and press Start | [Section 34.3](../section-6-mini-swerve/34-vision-apriltags-auto-align-and-pose-fusion.md#343-the-camera-trusts-your-heading) |
| The pose jumps between two places | Two tags with the same number in the room | [Section 34.9](../section-6-mini-swerve/34-vision-apriltags-auto-align-and-pose-fusion.md#when-something-looks-wrong) |
| The pose shakes while the robot stands still | The camera's mount, and then `STD_DEV_AT_ONE_METER` | [Section 34.4](../section-6-mini-swerve/34-vision-apriltags-auto-align-and-pose-fusion.md#344-which-answers-to-believe) |

---

## The Elevator, the Arm, and the Intake

| What you see | Check first | Read |
|---|---|---|
| Homing ends in the middle of nowhere | Something rubs. Do **not** raise the volts | [Section 35.13](../section-7-competition/35-mechanisms-and-subsystems.md#when-something-looks-wrong) |
| The arm moves one way, but not the other | A fence (a soft limit) in the Talon FX, because the offset is wrong | [Section 35.13](../section-7-competition/35-mechanisms-and-subsystems.md#when-something-looks-wrong) |
| It sags, or it drifts upward | kG. Let the robot weigh itself again | [Section 35.9](../section-7-competition/35-mechanisms-and-subsystems.md#359-let-the-robot-weigh-itself) |
| It holds well empty, and sinks with a piece | kG, measured with a piece in it | [Section 35.13](../section-7-competition/35-mechanisms-and-subsystems.md#when-something-looks-wrong) |
| The rollers do not stop when a piece is in | `BeamBroken`: clean the sensor, and check its port | [Section 35.13](../section-7-competition/35-mechanisms-and-subsystems.md#when-something-looks-wrong) |
| It is slow | Is it **asked** to be slow, can it not **follow**, or is the **battery** tired? | [Section 39.1](../section-7-competition/39-full-sysid-and-competition-tuning.md#391-what-does-tuned-mean) |

---

## The Air

Before you touch a cylinder or a tube: disable, switch off the main breaker, open the vent, and wait until **both** gauges read zero. ([Section 37.10](../section-7-competition/37-pneumatics-and-solenoids.md#3710-on-the-real-robot))

| What you see | Check first | Read |
|---|---|---|
| The pressure climbs above 120 psi | **Disable at once, and vent.** Do not enable again until you know why | [Section 37.10](../section-7-competition/37-pneumatics-and-solenoids.md#step-3-the-first-air) |
| The compressor never starts | The robot is not enabled, or the pressure switch is not plugged in | [Section 37.10](../section-7-competition/37-pneumatics-and-solenoids.md#when-something-looks-wrong) |
| The compressor never stops | A leak, or an open vent | [Section 37.10](../section-7-competition/37-pneumatics-and-solenoids.md#when-something-looks-wrong) |
| The valve clicks, and nothing moves | The regulator is closed, or a tube is in the wrong port | [Section 37.10](../section-7-competition/37-pneumatics-and-solenoids.md#when-something-looks-wrong) |
| It works until the last minute of the match | It uses more air than the compressor makes | [Section 37.3](../section-7-competition/37-pneumatics-and-solenoids.md#373-how-strong-and-how-hungry) |

---

## Dashboards, Logs, and Slow Loops

| What you see | Check first | Read |
|---|---|---|
| Elastic says it is disconnected | Is the program running, and is the address right? It is **localhost** for the XRP | [Section 24.10](../section-4-command-based/24-smartdashboard-shuffleboard-and-live-tuning.md#make-it-permanent) |
| A widget is missing | Click **Add Widget** and look in the **SmartDashboard** folder. Things appear only after the program publishes them | [Section 2.8](../section-1-foundations/02-setting-up-your-environment.md#28-verifying-everything-works) |
| A number that you type snaps back | The code writes the same value in every loop | [Section 24.7](../section-4-command-based/24-smartdashboard-shuffleboard-and-live-tuning.md#247-live-tuning-the-old-way-and-its-traps) |
| A tuned number is gone after a restart | That is how it works. Copy it into the constants | [Section 24.10](../section-4-command-based/24-smartdashboard-shuffleboard-and-live-tuning.md#make-it-permanent) |
| AdvantageScope shows no `Drivetrain` folder | Choose **NetworkTables 4 (AdvantageKit)** as the live source | [Section 17.5](../section-3-autonomous-control/17-advantagekit-and-the-io-layer.md#175-a-first-look-at-advantagescope) |
| SysId finds no tests, or closes by itself | Export the log from AdvantageScope first | [Section 33.6](../section-6-mini-swerve/33-sysid-on-the-mini-swerve.md#336-sysid-in-the-simulator-where-you-know-the-answer), [Section 39.6](../section-7-competition/39-full-sysid-and-competition-tuning.md#396-run-it-and-read-it) |
| Replay gives a different answer than the match | Something reaches the code without going through an IO layer. Start at the **first** difference | [Section 25.9](../section-5-advantagekit-capstone/25-advantagescope-visualizing-and-replaying-logs.md#259-your-first-replay-and-a-replay-that-lies), [Section 38.6](../section-7-competition/38-advantagekit-on-the-competition-robot.md#386-did-the-log-catch-everything) |
| Loops are late all the time | Something waits in every loop. Look for a device that does not answer | [Section 38.10](../section-7-competition/38-advantagekit-on-the-competition-robot.md#step-4-are-the-loops-on-time) |

---

## It Worked Yesterday

1. **Change the battery.** It is the cheapest test there is.
2. **Look and touch, with the power off.** Loose wires, loose bolts, something wrapped around an axle.
3. **Go back to the last version that worked**, and try that. If it fails too, the code did not do it. ([Section 10.9](../section-2-driving-sensing/10-debugging-error-messages-and-git-archaeology.md#109-time-travel-checking-out-and-reverting))
4. **If the old version works, let Git find the change.** `git bisect` needs about seven tries for a hundred commits. ([Section 10.10](../section-2-driving-sensing/10-debugging-error-messages-and-git-archaeology.md#1010-git-bisect-binary-search-for-bugs))
5. **Compare two logs**, the good one and the bad one. On the Competition Bot, put their two match reports next to each other. ([Section 38.7](../section-7-competition/38-advantagekit-on-the-competition-robot.md#387-one-page-per-match))

And if it works in the shop, but not at the event: check where you put the robot down, then the light on the tags, and then the carpet. ([Section 36.9](../section-7-competition/36-full-field-auto-routines.md#when-something-looks-wrong))

---

## Git Says No

Your work is almost never lost. Do not delete the folder.

| What you see | What to do | Read |
|---|---|---|
| `git push` is **rejected** | GitHub has commits that you do not have. `git pull`, and then push again | [Section 3.7](../section-1-foundations/03-git-and-github.md#37-pushing-to-github) |
| `Need to specify how to reconcile divergent branches` | Once per computer: `git config --global pull.rebase false`. Then pull again | [Section 11.7](../section-2-driving-sensing/11-collaboration-and-merge-conflicts.md#git-pull-is-two-commands-in-one) |
| `<<<<<<<` in your code | A merge conflict. Decide what the code should be, and delete the markers | [Section 11.8](../section-2-driving-sensing/11-collaboration-and-merge-conflicts.md#118-anatomy-of-a-merge-conflict) |
| A merge that you do not understand | `git merge --abort` puts everything back | [Section 11.8](../section-2-driving-sensing/11-collaboration-and-merge-conflicts.md#the-escape-hatch-git-merge---abort) |
| `You are in 'detached HEAD' state` | You are visiting an old commit. `git checkout main` brings you back | [Section 10.9](../section-2-driving-sensing/10-debugging-error-messages-and-git-archaeology.md#109-time-travel-checking-out-and-reverting) |
| A bad commit is already on GitHub | `git revert` makes a new commit that undoes it | [Section 10.9](../section-2-driving-sensing/10-debugging-error-messages-and-git-archaeology.md#undoing-a-commit-safely-git-revert) |

---

## Tuning: What to Change, and in What Order

Tuning is not guessing until it looks good. It is **measure, change one thing, measure again**, and it has an order. If you skip a step, the next one will hide the mistake instead of fixing it.

1. **Repair first.** A gain cannot fix a loose belt, a wheel that rubs, or a wrong sign. If one module is different from the other three, repair the module. ([Section 33.7](../section-6-mini-swerve/33-sysid-on-the-mini-swerve.md#step-4-four-modules-four-answers))
2. **Have something to compare with.** A graph, a report, or a tape measure and a table. ([Section 39.2](../section-7-competition/39-full-sysid-and-competition-tuning.md#392-a-page-to-compare))
3. **Set the current limits**, on a robot that has them. They protect the motors and the battery, and they change what the robot can do. ([Section 39.3](../section-7-competition/39-full-sysid-and-competition-tuning.md#393-a-battery-that-sags))
4. **Feedforward.** Measure the volts that the job needs: kG to hold, kS to start, kV to keep going, kA to speed up. ([Section 16.2](../section-3-autonomous-control/16-sysid-characterization-on-the-xrp.md#162-what-it-takes-to-move-a-robot-ks-kv-and-ka), [Section 33.7](../section-6-mini-swerve/33-sysid-on-the-mini-swerve.md#337-on-the-robot-eight-real-tests), [Section 39.6](../section-7-competition/39-full-sysid-and-competition-tuning.md#396-run-it-and-read-it))
5. **kP.** Raise it until the robot is quick, and lower it when it starts to swing.
6. **A little kD or kI, only if you need it.** Often you do not.
7. **Speeds and accelerations.** Ask for more only when it can follow what you ask for now. ([Section 39.8](../section-7-competition/39-full-sysid-and-competition-tuning.md#398-faster-within-a-budget))
8. **Write it down.** The number goes into the constants, and the date and the floor go into the commit message.

### Reading the graph

Put the target and the measurement on one graph, and look at the shape.

| What you see | Most likely | Try |
|---|---|---|
| It is slow, and stops well short | kP is too low | Double kP |
| It stops just short, every time | Friction, or gravity | kS or kG first, and then a small kI |
| It goes past, comes back, and settles | kP is a little too high | Lower kP, or add a little kD |
| It swings and does not stop | kP is much too high | **Let go, or disable.** Cut kP in half |
| It stops short, waits, and then jumps past | kI is too high | Lower kI, or make the I zone smaller |
| It buzzes at the target | kD, kP, or kS is too high | Lower kD first. In the Talon FX, lower kS first |
| At a steady speed, it is a bit low at **every** speed | kS is too small | Raise kS a little |
| It is right when slow, and low when fast | kV is too small | Raise kV by 1 or 2 percent |
| It moves away from the target | A sign is wrong | Fix the sign, never the gain |
| It is perfect, but the command never ends | The tolerance is tighter than the robot can reach | Tune more, or widen the tolerance a little |

### Which recipe do I need?

| You are tuning | Go to |
|---|---|
| Turning or driving a distance on the XRP | [Section 15.9](../section-3-autonomous-control/15-pid-control-making-the-robot-accurate.md#a-tuning-recipe), and then [Section 16.9](../section-3-autonomous-control/16-sysid-characterization-on-the-xrp.md#retune-pid-has-a-smaller-job-now) |
| The line follower | [Section 22.9](../section-4-command-based/22-state-machines.md#tuning) |
| Parking at the wall | [Section 26.8](../section-5-advantagekit-capstone/26-xrp-capstone-project.md#step-2-tune-park-kp) |
| Swerve wheels: rolling and steering | [Section 33.8](../section-6-mini-swerve/33-sysid-on-the-mini-swerve.md#step-2-tune-the-rolling) |
| Following a path | [Section 32.9](../section-6-mini-swerve/32-path-following-with-pathplanner.md#step-6-tune-if-you-need-to) |
| Elevator or arm | [Section 35.13](../section-7-competition/35-mechanisms-and-subsystems.md#3513-on-the-real-robot), and then [Section 39.10](../section-7-competition/39-full-sysid-and-competition-tuning.md#3910-on-the-real-robot) |
| A SysId result that looks strange | [Section 16.7](../section-3-autonomous-control/16-sysid-characterization-on-the-xrp.md#when-the-fit-looks-wrong), [Section 33.7](../section-6-mini-swerve/33-sysid-on-the-mini-swerve.md#step-4-four-modules-four-answers), [Section 39.10](../section-7-competition/39-full-sysid-and-competition-tuning.md#when-something-looks-wrong) |

> **Numbers do not travel**
>
> Every gain belongs to the robot, the floor, and the battery that it was measured on. Do not copy one from another robot, from the simulator, or from this book. Measure your own.

---

## Asking for Help

Everybody gets stuck, and good teams ask early. You will get a better answer, and get it faster, if you bring these five things:

1. What you **expected**, and what **happened** instead.
2. The **whole** error message, copied as text, and not a photo of half a screen.
3. What you **changed** since it last worked.
4. What you have already **tried**.
5. A link to your code on GitHub, and the log file if there is one.

Often, writing this down shows you the answer before you send it.

> **Additional Resources**
>
> The book uses WPILib 2026, so the WPILib links go to the 2026 pages.
>
> * **WPILib: Reading Stacktraces**: [docs.wpilib.org](https://docs.wpilib.org/en/2026/docs/software/basic-programming/reading-stacktraces.html) many common crashes, each with its cause
> * **WPILib: Driver Station**: [docs.wpilib.org](https://docs.wpilib.org/en/2026/docs/software/driverstation/driver-station.html) what every light and tab means
> * **WPILib: Introduction to PID**: [docs.wpilib.org](https://docs.wpilib.org/en/2026/docs/software/advanced-controls/introduction/introduction-to-pid.html) with tuning exercises in your browser, where nothing can break
> * **CTRE: Phoenix 6 documentation**: [v6.docs.ctr-electronics.com](https://v6.docs.ctr-electronics.com/en/stable/) the Talon FX, the CANcoder, and the Pigeon 2
> * **Chief Delphi**: [chiefdelphi.com](https://www.chiefdelphi.com) the forum where FRC teams help each other. Search first: somebody has had your problem

---

*Did your robot do something that is not on this page? When you have fixed it, write down what you saw and what it was, in your team's own notes. Next year, somebody will be glad that you did.*

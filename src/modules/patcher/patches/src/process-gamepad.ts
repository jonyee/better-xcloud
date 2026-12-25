// Injected into GamepadProcessor.processGamePad() on play.xbox.com
type GamepadProcessor = {
    gamepadIsIdle: Map<number, boolean>;
    inputSink: any;

    bxHomeStates: any;
    bxSkipSendUntil: number;
};

declare const $gamepadVar$: Gamepad;
declare const $this$: GamepadProcessor;

const self = $this$;
const currentGamepad = $gamepadVar$;

const btnHome = currentGamepad.buttons[16];
// Controller shortcuts
if (btnHome) {
    if (!self.bxHomeStates) {
        self.bxHomeStates = {};
    }

    let hijack = false;

    if (btnHome.pressed) {
        hijack = true;
        self.gamepadIsIdle.set(currentGamepad.index, false);

        if (self.bxHomeStates[currentGamepad.index]) {
            const lastTimestamp = self.bxHomeStates[currentGamepad.index].timestamp;

            if (currentGamepad.timestamp !== lastTimestamp) {
                self.bxHomeStates[currentGamepad.index].timestamp = currentGamepad.timestamp;

                const handled = window.BX_EXPOSED.handleControllerShortcut(currentGamepad);
                if (handled) {
                    self.bxHomeStates[currentGamepad.index].shortcutPressed += 1;
                }
            }
        } else {
            // First time pressing > save current timestamp
            window.BX_EXPOSED.resetControllerShortcut(currentGamepad.index);
            self.bxHomeStates[currentGamepad.index] = {
                shortcutPressed: 0,
                timestamp: currentGamepad.timestamp,
            };
        }
    } else if (self.bxHomeStates[currentGamepad.index]) {
        hijack = true;
        const info = structuredClone(self.bxHomeStates[currentGamepad.index]);

        // Home button released
        self.bxHomeStates[currentGamepad.index] = null;

        if (info.shortcutPressed === 0) {
            // No shortcut was triggered: send a Nexus press & release
            const fakeGamepadMapping: XcloudGamepad = {
                GamepadIndex: currentGamepad.index,
                A: 0, B: 0, X: 0, Y: 0,
                LeftShoulder: 0, RightShoulder: 0,
                LeftTrigger: 0, RightTrigger: 0,
                View: 0, Menu: 0,
                LeftThumb: 0, RightThumb: 0,
                DPadUp: 0, DPadDown: 0, DPadLeft: 0, DPadRight: 0,
                Nexus: 1,
                LeftThumbXAxis: 0, LeftThumbYAxis: 0,
                RightThumbXAxis: 0, RightThumbYAxis: 0,
                PhysicalPhysicality: 0, VirtualPhysicality: 0,
                Dirty: true, Virtual: false,
            };

            const isLongPress = (currentGamepad.timestamp - info.timestamp) >= 500;
            const pressMs = isLongPress ? 500 : 100;

            // Don't send regular input while the fake Nexus button is being pressed
            self.bxSkipSendUntil = performance.now() + pressMs;
            self.inputSink.onGamepadInput(performance.now(), [fakeGamepadMapping]);

            window.setTimeout(() => {
                const releasedMapping = { ...fakeGamepadMapping, Nexus: 0, Dirty: true };
                self.inputSink.onGamepadInput(performance.now(), [releasedMapping]);
            }, pressMs);
        }
    }

    if (hijack) {
        // Hijack this button
        // @ts-ignore
        return;
    }
}

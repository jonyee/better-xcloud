import { GlobalPref } from "@/enums/pref-keys";
import { BxEventBus } from "@/utils/bx-event-bus";
import { getGlobalPref } from "@/utils/pref-utils";
import { SettingElement } from "@/utils/setting-element";
import { BxSelectElement } from "@/web-components/bx-select";

export function createRemotePlayResolutionSelect(id?: string) {
    const pref = GlobalPref.REMOTE_PLAY_STREAM_RESOLUTION;
    const $select = SettingElement.fromPref(pref);
    if (!($select instanceof HTMLSelectElement)) {
        throw new Error('Missing Remote Play resolution options');
    }
    if (id) {
        $select.id = $select.name = id;
    }

    const $control = BxSelectElement.create($select);
    // The console list and the settings dialog each keep their own control.
    BxEventBus.Script.on('setting.changed', ({ settingKey }) => {
        if (settingKey === pref) {
            $control.value = getGlobalPref(pref);
        }
    });
    return $control;
}

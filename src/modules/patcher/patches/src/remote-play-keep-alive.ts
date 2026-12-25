declare const $this$: any;
declare const e: string;

try {
    const msg = JSON.parse(e);
    if (msg.reason === 'WarningForBeingIdle' && window.BX_EXPOSED.isRemotePlayStreamPage()) {
        $this$.sendKeepAlive();
        // @ts-ignore
        return;
    }
} catch (ex) { console.log(ex); }

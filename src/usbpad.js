// A stopgap for testing, not part of the game: reads a wired Xbox One pad
// straight over USB (WebUSB, so Chrome only), for a Mac that has no driver
// for it, and has navigator.getGamepads() report it as if the browser knew
// it. The game then reads it like any other pad (input.js, "gamepad").
//
// To take it out: delete this file, and the two lines in devtools.js that
// name it (the import, and `...usbPadPanel()`).
//
// Turned on and off from the dev panel. Once allowed, it comes back by itself
// after a reload or when plugged in again, until it is turned off there.
//
// The protocol (Microsoft calls it GIP) is as Linux's driver has it:
// drivers/input/joystick/xpad.c. Written for a PDP pad, 0e6f:02a0.

const XBOX_ONE = { classCode: 0xff, subclassCode: 0x47, protocolCode: 0xd0 }; // the interface every wired Xbox One pad has
const INPUT = 0x20, GUIDE = 0x07;
// Power on, light on, and "authentication done", without which a PDP pad
// sends nothing. The third byte is a count of what has been sent.
const START = [[0x05, 0x20, 0, 1, 0x00], [0x0a, 0x20, 0, 3, 0x00, 0x01, 0x14], [0x06, 0x20, 0, 2, 0x01, 0x00]];

let device = null; // the one being read
let pad = null;    // what getGamepads() reports for it
let sent = 0;
let trouble = '';
let show = () => {}; // bring the panel up to date

// From a packet to the browser's standard layout.
const BUTTONS = [ // byte, bit, for each button in order; the triggers (6 and 7) are not bits
  [4, 4], [4, 5], [4, 6], [4, 7], [5, 4], [5, 5], null, null, [4, 3], [4, 2], [5, 6], [5, 7], [5, 0], [5, 1], [5, 2], [5, 3],
];
function readInput(d) {
  const trigger = (at) => Math.min(1, d.getUint16(at, true) / 1023);
  const axis = (at) => Math.max(-1, d.getInt16(at, true) / 32767);
  BUTTONS.forEach((where, i) => {
    const value = where ? (d.getUint8(where[0]) >> where[1]) & 1 : trigger(i === 6 ? 6 : 8);
    pad.buttons[i] = { pressed: value > 0.1, touched: value > 0, value };
  });
  pad.axes = [axis(10), -axis(12), axis(14), -axis(16)]; // the pad has up as positive, the browser as negative
  pad.timestamp = performance.now();
}

async function open(d) {
  if (device) return;
  device = d;
  trouble = '';
  try {
    await d.open();
    if (!d.configuration) await d.selectConfiguration(1);
    const face = d.configuration.interfaces.find(({ alternates: [a] }) => a.interfaceClass === XBOX_ONE.classCode
      && a.interfaceSubclass === XBOX_ONE.subclassCode && a.interfaceProtocol === XBOX_ONE.protocolCode && a.endpoints.length >= 2);
    if (!face) throw new Error('not a wired Xbox One pad');
    await d.claimInterface(face.interfaceNumber);
    const ends = face.alternates[0].endpoints;
    const from = ends.find((e) => e.direction === 'in'), to = ends.find((e) => e.direction === 'out').endpointNumber;
    const send = (bytes, count = sent++) => { bytes = Uint8Array.from(bytes); bytes[2] = count; return d.transferOut(to, bytes); };
    for (const packet of START) await send(packet);
    if (device !== d) throw new Error('turned off'); // while it was being started

    pad = {
      id: `${d.productName} (USB, Xbox layout)`, index: 100, connected: true, mapping: 'standard', timestamp: 0,
      axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
    };
    window.dispatchEvent(new Event('gamepadconnected'));
    show();
    while (device === d) {
      const { data, status } = await d.transferIn(from.endpointNumber, from.packetSize);
      if (status === 'stall') { await d.clearHalt('in', from.endpointNumber); continue; }
      if (!data || data.byteLength < 5) continue;
      const kind = data.getUint8(0);
      if (kind === INPUT && data.byteLength >= 18) readInput(data);
      else if (kind === GUIDE) {
        const down = data.getUint8(4) & 3;
        pad.buttons[16] = { pressed: !!down, touched: !!down, value: down ? 1 : 0 };
        // It repeats this until it is told it was heard.
        if (data.getUint8(1) === 0x30) await send([0x01, 0x20, 0, 9, 0, GUIDE, 0x20, 2, 0, 0, 0, 0, 0], data.getUint8(2));
      }
      show();
    }
  } catch (e) {
    if (device === d) trouble = e.message; // otherwise it was turned off, which ends the read too
  }
  if (device === d) device = pad = null;
  try { await d.close(); } catch { /* unplugged */ }
  show();
}

async function toggle() {
  if (device) {
    const d = device;
    device = pad = null;
    show();
    try { await d.close(); await d.forget(); } catch { /* unplugged */ }
    return;
  }
  try {
    await open(await navigator.usb.requestDevice({ filters: [XBOX_ONE, { vendorId: 0x0e6f }] }));
  } catch (e) {
    if (e.name !== 'NotFoundError') trouble = e.message; // that one is the browser's list closed without a choice
    show();
  }
}

if (navigator.usb) {
  const real = navigator.getGamepads.bind(navigator);
  navigator.getGamepads = () => (pad ? [...real(), pad] : real());
  const again = async () => { const [d] = await navigator.usb.getDevices(); if (d) open(d); };
  navigator.usb.addEventListener('connect', again);
  again().catch(() => {});
}

// The heading, button and live readout for the dev panel.
export function usbPadPanel() {
  const heading = document.createElement('h2'), button = document.createElement('button'), says = document.createElement('p');
  heading.textContent = 'Gamepad over USB';
  button.addEventListener('click', toggle);
  button.disabled = !navigator.usb;
  show = () => {
    button.textContent = pad ? 'On (click to turn off)' : 'Off (click to choose a wired Xbox One pad)';
    button.classList.toggle('current', !!pad);
    says.textContent = !navigator.usb ? 'Needs Chrome, at localhost or 127.0.0.1.'
      : trouble ? `Trouble: ${trouble}`
      : !pad ? ''
      : `sticks ${pad.axes.map((a) => a.toFixed(1)).join(' ')}, buttons ${pad.buttons.flatMap((b, i) => (b.pressed ? i : [])).join(' ') || 'none'}`;
  };
  show();
  return [heading, button, says];
}

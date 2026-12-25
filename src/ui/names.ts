const kbd = (...keys: string[]): string => keys.map((k) => `<kbd>${k}</kbd>`).join(' ')

/** What each control is called on screen, by the device in use. */
export const NAMES = {
  keys: {
    move: kbd('W', 'A', 'S', 'D'), light: `${kbd('J')} or left mouse`, heavy: `${kbd('K')} or ${kbd('Shift')} + left mouse`, guard: `${kbd('L')} or right mouse`,
    dash: kbd('Space'), art: `${kbd('F')} or ${kbd('I')}`, look: 'mouse or arrow keys', pause: kbd('Esc'),
  },
  pad: { move: 'left stick', light: kbd('R1', 'RB'), heavy: kbd('R2', 'RT'), guard: kbd('L1', 'LB'), dash: kbd('○', 'B'), art: kbd('L3'), look: 'right stick', pause: 'menu button' },
}

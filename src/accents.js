// Partials: frequency ratio, peak gain, length scale, optional attack in ms.
// Notes: delay in ms, semitones above root, length in ms, initial pitch bend in cents.
const voices = {
  kafka: {
    root: 293.66, attack: 16,
    partials: [[1,.032,1,12,'triangle'],[2,.011,.75],[3,.005,.58],[4,.003,.35]],
    choose: [[0,0,265,-26],[116,7,288],[212,15,408,-35]],
    joke: [[0,12,172],[115,11,174],[243,7,220],[352,15,316,-22]],
    win: [[0,0,212],[115,3,255],[221,7,316],[330,14,460,-25]],
    loss: [[0,10,324],[196,7,312],[353,3,380],[488,0,420,-22]],
  },
  alya: {
    root: 740, attack: 4,
    partials: [[1, .029, 1], [2.67, .005, .48], [4.07, .002, .32]],
    choose: [[0, 0, 174], [87, 7, 236]],
    joke: [[0, 7, 114], [77, 7, 131, -40], [221, 3, 234, 120]],
    win: [[0, -5, 191], [88, 2, 208], [194, 4, 252], [310, 7, 340]],
    loss: [[0, 0, 236], [159, -3, 223], [312, -5, 291, 44]],
  },
  masha: {
    root: 392, attack: 14,
    partials: [[1, .033, 1], [2, .007, .6], [3, .002, .4]],
    choose: [[0, 0, 213], [87, 4, 236]],
    joke: [[0, 2, 170], [130, 7, 138, -65], [254, 4, 249]],
    win: [[0, 0, 255], [109, 4, 250], [221, 9, 238], [352, 7, 366]],
    loss: [[0, 4, 274], [165, 2, 251], [331, 0, 353]],
  },
  miku: {
    root: 494, attack: 9,
    partials: [[1, .027, 1], [2, .009, .93, 24], [3, .006, .57], [5, .002, .39]],
    choose: [[0, -2, 131, -65], [94, 3, 223, -135]],
    joke: [[0, 2, 138, -180], [99, 5, 162, -100], [271, 0, 194, 210]],
    win: [[0, -2, 168, -90], [103, 3, 198, -110], [235, 5, 161], [363, 10, 285, -140]],
    loss: [[0, 3, 225, -50], [174, 0, 223, 100], [337, -2, 274, 150]],
  },
  teto: {
    root: 440, attack: 5,
    partials: [[1, .039, 1, 5, 'triangle'], [2, .008, .68]],
    choose: [[0, 0, 116, 92], [69, 7, 114, -90], [145, 5, 155, 135]],
    joke: [[0, 7, 113, -250], [82, 10, 135, -105], [243, -5, 239, 650]],
    win: [[0, 0, 127, 85], [86, 7, 136, -80], [170, 4, 162], [298, 12, 289, -165]],
    loss: [[0, 5, 145, -90], [114, 3, 161], [267, -4, 283, 310]],
  },
}

const playing = new WeakMap()

export function accent(audio, id, event) {
  if (!audio || audio.state === 'closed' || !['choose', 'joke', 'win', 'loss'].includes(event)) return false
  const now = audio.currentTime
  const previous = playing.get(audio)
  if (previous) {
    // Fade a sounding note and cancel future strikes before the next character speaks.
    previous.bus.gain.setValueAtTime(1, now)
    previous.bus.gain.linearRampToValueAtTime(0, now + .008)
    for (const osc of previous.nodes) osc.stop(now + .009)
    playing.delete(audio)
  }
  const voice = voices[id]
  const notes = voice?.[event]
  if (!notes) return false
  const bus = audio.createGain()
  bus.connect(audio.destination)
  const nodes = []
  playing.set(audio, {bus, nodes})
  for (const [delay, step, ms, cents = 0] of notes) {
    const start = now + .01 + delay / 1000
    const hz = voice.root * 2 ** (step / 12)
    for (const [ratio, peak, scale, attack = voice.attack, wave = 'sine'] of voice.partials) {
      const end = start + ms * scale / 1000
      const osc = audio.createOscillator()
      osc.type = wave
      osc.frequency.value = hz * ratio
      osc.detune.setValueAtTime(cents, start)
      osc.detune.linearRampToValueAtTime(0, start + Math.min(.055, (end - start) * .5))
      const env = audio.createGain()
      env.gain.setValueAtTime(0, start)
      env.gain.linearRampToValueAtTime(peak, start + attack / 1000)
      env.gain.exponentialRampToValueAtTime(peak * .01, end - .006)
      env.gain.linearRampToValueAtTime(0, end)
      osc.connect(env).connect(bus)
      osc.start(start)
      osc.stop(end)
      nodes.push(osc)
    }
  }
  // The final note's fundamental outlasts its overtones.
  nodes[nodes.length - voice.partials.length].onended = () => {
    bus.disconnect()
    if (playing.get(audio)?.bus === bus) playing.delete(audio)
  }
  return true
}

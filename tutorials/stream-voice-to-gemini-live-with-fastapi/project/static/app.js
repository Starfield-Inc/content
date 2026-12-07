// Browser side: capture microphone audio, send it to /ws, play the reply, show the transcript.

const toggle = document.getElementById("toggle");
const statusEl = document.getElementById("status");
const transcriptEl = document.getElementById("transcript");

let socket = null;
let micStream = null;
let micContext = null;
let playContext = null;
let playTime = 0;
let listening = false;
let currentBody = null;   // the text node that the current transcript line writes into
let currentRole = null;

function setStatus(text) {
  statusEl.textContent = text;
}

// Append transcript text to the open line for this speaker, or start a new line.
function addTranscript(role, text) {
  if (!currentBody || currentRole !== role) {
    const line = document.createElement("div");
    line.className = "line " + role;
    const who = document.createElement("span");
    who.className = "who";
    who.textContent = role === "user" ? "You" : "Gemini";
    currentBody = document.createElement("span");
    line.append(who, currentBody);
    transcriptEl.append(line);
    currentRole = role;
  }
  currentBody.textContent += text;
}

// Reply audio is raw 16-bit little-endian PCM at 24 kHz, mono.
function playReply(arrayBuffer) {
  const samples = new Int16Array(arrayBuffer);
  const buffer = playContext.createBuffer(1, samples.length, 24000);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    data[i] = samples[i] / 0x8000;
  }
  const source = playContext.createBufferSource();
  source.buffer = buffer;
  source.connect(playContext.destination);
  playTime = Math.max(playTime, playContext.currentTime);
  source.start(playTime);
  playTime += buffer.duration;
}

function onMessage(event) {
  if (event.data instanceof ArrayBuffer) {
    playReply(event.data);
    return;
  }
  const msg = JSON.parse(event.data);
  if (msg.type === "transcript") {
    addTranscript(msg.role, msg.text);
  } else if (msg.type === "turn_complete") {
    currentBody = null;
    currentRole = null;
    if (!listening) socket.close();
  } else if (msg.type === "interrupted") {
    currentBody = null;
    currentRole = null;
  } else if (msg.type === "error") {
    setStatus("Error: " + msg.message);
  }
}

async function start() {
  toggle.disabled = true;
  try {
    playContext = new AudioContext({ sampleRate: 24000 });
    micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    micContext = new AudioContext({ sampleRate: 16000 });
    await micContext.audioWorklet.addModule("/static/pcm-worklet.js");

    const mic = micContext.createMediaStreamSource(micStream);
    const capture = new AudioWorkletNode(micContext, "pcm-capture");
    // A silent gain node keeps the capture node running without playing the mic back.
    const silent = new GainNode(micContext, { gain: 0 });
    mic.connect(capture);
    capture.connect(silent);
    silent.connect(micContext.destination);

    socket = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/ws");
    socket.binaryType = "arraybuffer";
    socket.onmessage = onMessage;
    socket.onclose = () => {
      listening = false;
      toggle.textContent = "Start";
      toggle.disabled = false;
      setStatus("Session closed. Press Start for a new one.");
    };
    capture.port.onmessage = (event) => {
      if (socket.readyState === WebSocket.OPEN) socket.send(event.data);
    };

    listening = true;
    toggle.textContent = "Stop";
    toggle.disabled = false;
    setStatus("Listening. Speak, then press Stop.");
  } catch (err) {
    setStatus("Could not start: " + err.message);
    toggle.disabled = false;
  }
}

function stop() {
  listening = false;
  micStream.getTracks().forEach((track) => track.stop());
  micContext.close();
  toggle.disabled = true;
  setStatus("Waiting for the reply...");
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ type: "end" }));
  }
}

toggle.addEventListener("click", () => (listening ? stop() : start()));

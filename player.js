document.addEventListener('DOMContentLoaded', () => {
    // -------------------- Elements --------------------
    const userInfo = document.getElementById('userInfo');
    const logoutBtn = document.getElementById('logoutBtn');
    const filePicker = document.getElementById('filePicker');
    const addTrackBtn = document.getElementById('addTrackBtn');
    const playlistEl = document.getElementById('playlist');
    const coverEl = document.getElementById('cover');
    const trackTitleEl = document.getElementById('trackTitle');
    const trackArtistEl = document.getElementById('trackArtist');
    const trackAlbumEl = document.getElementById('trackAlbum');
    const trackYearEl = document.getElementById('trackYear');

    const remotePlayPause = document.getElementById('remotePlayPause');
    const remotePrev = document.getElementById('remotePrev');
    const remoteNext = document.getElementById('remoteNext');
    const remoteSeekBack = document.getElementById('remoteSeekBack');
    const remoteSeekForward = document.getElementById('remoteSeekForward');
    const remoteVolume = document.getElementById('remoteVolume');

    const gestureStatus = document.getElementById('gestureStatus');
    const pointerStatus = document.getElementById('pointerStatus');
    const video = document.getElementById('webcam');
    const cursor = document.getElementById('virtual-cursor');
    const ring = document.getElementById('cursor-ring');

    // -------------------- Auth --------------------
    try {
        const s = localStorage.getItem('gm_loggedIn_v1');
        if (s) {
            const u = JSON.parse(s);
            userInfo.textContent = u.name || u.email || 'Guest';
        } else {
            userInfo.textContent = 'Guest';
        }
    } catch (e) {
        userInfo.textContent = 'Guest';
    }

    logoutBtn.addEventListener('click', () => {
        localStorage.removeItem('gm_loggedIn_v1');
        location.href = 'index.html';
    });

    // -------------------- Audio & Playlist --------------------
    const audio = new Audio();
    audio.preload = 'metadata';
    let playlist = [];
    let currentIndex = -1;

    remoteVolume.value = 0.8;
    audio.volume = +remoteVolume.value;

    remoteVolume.addEventListener('input', () => {
        audio.volume = +remoteVolume.value;
    });

    function renderPlaylist() {
        playlistEl.innerHTML = '';
        playlist.forEach((t, i) => {
            const li = document.createElement('li');
            li.dataset.index = i;
            li.textContent = t.title; // Only show title, no cover in list
            li.addEventListener('click', () => playTrack(i));
            playlistEl.appendChild(li);
        });
    }

    function setTrackMeta(meta) {
        trackTitleEl.textContent = meta.title || 'No track loaded';
        trackArtistEl.textContent = meta.artist || '—';
        trackAlbumEl.textContent = meta.album || '—';
        trackYearEl.textContent = meta.year || '—';
        coverEl.src = meta.coverUrl || 'music-bgwallpaper.jpg';
    }

    function playTrack(index) {
        if (index < 0 || index >= playlist.length) return;
        currentIndex = index;
        const t = playlist[index];
        audio.src = t.url;
        audio.play().catch(() => {});
        setTrackMeta(t);
        updateRemotePlayPauseUI(true);
    }

    function updateRemotePlayPauseUI(isPlaying) {
        remotePlayPause.textContent = isPlaying ? '▮/▶' : '▶︎/▮';
    }

    function playNext() {
        if (playlist.length) playTrack((currentIndex + 1) % playlist.length);
    }

    function playPrev() {
        if (playlist.length) playTrack((currentIndex - 1 + playlist.length) % playlist.length);
    }

    remotePlayPause.addEventListener('click', () => {
        audio.paused ? audio.play() : audio.pause();
    });

    remotePrev.addEventListener('click', playPrev);
    remoteNext.addEventListener('click', playNext);

    remoteSeekBack.addEventListener('click', () => {
        audio.currentTime = Math.max(0, audio.currentTime - 5);
    });

    remoteSeekForward.addEventListener('click', () => {
        audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 5);
    });

    audio.addEventListener('play', () => updateRemotePlayPauseUI(true));
    audio.addEventListener('pause', () => updateRemotePlayPauseUI(false));
    audio.addEventListener('ended', playNext);

    // -------------------- File Picker --------------------
    addTrackBtn.addEventListener('click', () => filePicker.click());

    filePicker.addEventListener('change', async (ev) => {
        const files = Array.from(ev.target.files || []);
        for (const file of files) {
            const url = URL.createObjectURL(file);
            const track = {
                file,
                url,
                title: file.name,
                artist: '',
                album: '',
                year: '',
                coverUrl: 'music-bgwallpaper.jpg'
            };

            // Extract metadata & album cover
            try {
                await new Promise((resolve) => {
                    window.jsmediatags.read(file, {
                        onSuccess: tag => {
                            const t = tag.tags || {};
                            if (t.title) track.title = t.title;
                            if (t.artist) track.artist = t.artist;
                            if (t.album) track.album = t.album;
                            if (t.year) track.year = t.year;
                            if (t.picture && t.picture.data){
                                let binary = '';
                                const bytes = t.picture.data;
                                for (let i=0; i<bytes.length; i++) binary += String.fromCharCode(bytes[i]);
                                track.coverUrl = `data:${t.picture.format};base64,${btoa(binary)}`;
                            }
                            resolve();
                        },
                        onError: () => resolve()
                    });
                });
            } catch(e) {}

            playlist.push(track);
            renderPlaylist();
            if (!audio.src || (audio.paused && currentIndex === -1)) playTrack(playlist.length - 1);
        }
        ev.target.value = '';
    });

    // -------------------- Gesture System --------------------
    const SMOOTH = 0.18;
    let lastX = window.innerWidth / 2;
    let lastY = window.innerHeight / 2;
    let lastClickAt = 0;
    const CLICK_COOLDOWN_MS = 900;
    const DWELL_MS = 850;
    let dwellStart = null;
    let dwellTargetEl = null;

    function isClickable(el) {
        if (!el) return false;
        const tag = (el.tagName || '').toLowerCase();
        if (el.id.startsWith('remote') || el.id === 'addTrackBtn' || el.classList.contains('btn-circle')) return true;
        if (tag === 'input' && el.type === 'range') return true;
        if (el.closest('li')) return true;
        return false;
    }

    function performClickAt(x, y) {
        if (performance.now() - lastClickAt < CLICK_COOLDOWN_MS) return;
        lastClickAt = performance.now();

        let el = document.elementFromPoint(x, y);
        if (!el) return;

        while (el && !isClickable(el)) el = el.parentElement;
        if (!el) return;

        if (el.tagName.toLowerCase() === 'input' && el.type === 'range') {
            const rect = el.getBoundingClientRect();
            const pct = Math.max(0, Math.min(1, (x - rect.left) / rect.width));
            el.value = pct;
            el.dispatchEvent(new Event('input', { bubbles: true }));
            return;
        }

        el.focus();
        el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
    }

    // -------------------- MediaPipe Hands --------------------
    const hands = new Hands({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4/${file}`
    });

    hands.setOptions({
        maxNumHands: 1,
        modelComplexity: 1,
        minDetectionConfidence: 0.6,
        minTrackingConfidence: 0.6
    });

    hands.onResults(onHandsResults);

    const cameraController = new Camera(video, {
        onFrame: async () => await hands.send({ image: video }),
        width: 1280,
        height: 720
    });

    cameraController.start().catch(err => {
        gestureStatus.textContent = 'Camera failed — allow camera & refresh';
        console.error(err);
    });

    function onHandsResults(results) {
        if (!results.multiHandLandmarks?.length) {
            gestureStatus.textContent = 'No hand detected';
            pointerStatus.textContent = 'Pointer: waiting...';
            dwellStart = null;
            ring.style.transform = "scale(0)";
            return;
        }

        const lm = results.multiHandLandmarks[0];
        const nx = 1 - lm[8].x, ny = lm[8].y;
        const pageX = nx * window.innerWidth;
        const pageY = ny * window.innerHeight;

        lastX = lastX * (1 - SMOOTH) + pageX * SMOOTH;
        lastY = lastY * (1 - SMOOTH) + pageY * SMOOTH;

        cursor.style.left = `${lastX}px`;
        cursor.style.top = `${lastY}px`;
        pointerStatus.textContent = `Pointer: ${Math.round(lastX)}, ${Math.round(lastY)}`;

        // Finger detection
        const idxUp = lm[8].y < lm[6].y - 0.02;
        const midUp = lm[12].y < lm[10].y - 0.02;
        const ringUp = lm[16].y < lm[14].y - 0.02;
        const pinkyUp = lm[20].y < lm[18].y - 0.02;
        const thumbOpen = lm[4].x > lm[3].x + 0.02;

        const fingersUpCount = [idxUp, midUp, ringUp, pinkyUp, thumbOpen].filter(Boolean).length;
        let gesture = fingersUpCount >= 4 ? 'Open palm' : fingersUpCount <= 1 ? 'Closed fist' : 'Hand detected';
        gestureStatus.textContent = gesture;

        // Gesture control
        if (gesture === 'Open palm' && audio.paused) {
            if (!audio.src && playlist.length) playTrack(0);
            else audio.play().catch(() => {});
        }

        if (gesture === 'Closed fist' && !audio.paused) audio.pause();

        // Dwell click
        const elUnder = document.elementFromPoint(lastX, lastY);
        const now = performance.now();

        if (isClickable(elUnder)) {
            if (!dwellStart || dwellTargetEl !== elUnder) {
                dwellStart = now;
                dwellTargetEl = elUnder;
            }
            const pct = Math.min(1, (now - dwellStart) / DWELL_MS);
            ring.style.transform = `scale(${pct})`;

            if (now - dwellStart >= DWELL_MS) {
                performClickAt(lastX, lastY);
                dwellStart = null;
                ring.style.transform = "scale(0)";
            }
        } else {
            dwellStart = null;
            dwellTargetEl = null;
            ring.style.transform = "scale(0)";
        }
    }

    gestureStatus.textContent = 'Ready — show your hand';
    pointerStatus.textContent = 'Pointer: ready';
});

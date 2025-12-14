// ================= SHARED VARIABLES =================
let events = JSON.parse(localStorage.getItem('events')) || [];
let participants = JSON.parse(localStorage.getItem('participants')) || {};
let attendance = JSON.parse(localStorage.getItem('attendance')) || {};

// ================= EVENTS =================
function loadEvents() {
    const list = document.getElementById('eventList');
    const currentUser = JSON.parse(localStorage.getItem('currentUser'));
    if (!list) return;

    list.innerHTML = events.map((event, index) => `
        <div class="feature-card event-card">
            <div class="event-info">
                <h3>${event.name}</h3>
                <p>${event.date}</p>
                <p>${event.desc || ''}</p>
            </div>
            ${currentUser?.role === 'official' ? `
                <div class="event-delete">
                    <button class="delete-btn" onclick="deleteEvent(${index})" title="Delete Event">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>` : ''}
        </div>
    `).join('');
}

function deleteEvent(index) {
    const user = JSON.parse(localStorage.getItem('currentUser'));
    if (!user || user.role !== 'official') return;
    if (!confirm('Delete this event?')) return;

    const removedEvent = events.splice(index, 1)[0];
    localStorage.setItem('events', JSON.stringify(events));

    if (participants[removedEvent.id]) {
        delete participants[removedEvent.id];
        localStorage.setItem('participants', JSON.stringify(participants));
    }

    loadEvents();
    loadAttendance();
    loadReports();
    loadParticipantEventSelect();
    loadRecords();
}

// ================= ATTENDANCE =================
const qrModal = document.getElementById('qrModal');
const qrCanvas = document.getElementById('qrCanvas');
document.getElementById('qrClose').onclick = () => qrModal.style.display = 'none';
window.onclick = event => { if (event.target == qrModal) qrModal.style.display = 'none'; };

function loadAttendance() {
    const select = document.getElementById('eventSelect');
    if (!select) return;

    select.innerHTML = '<option value="">Select Event</option>' +
        events.map(e => `<option value="${e.id}">${e.name}</option>`).join('');

    select.removeEventListener('change', generateQR);
    select.addEventListener('change', generateQR);
}

function generateQR() {
    const eventId = document.getElementById('eventSelect').value;
    if (!eventId) return;

    qrCanvas.getContext('2d').clearRect(0, 0, qrCanvas.width, qrCanvas.height);
    const qrURL = `${window.location.origin}${window.location.pathname}?event=${eventId}`;

    QRCode.toCanvas(qrCanvas, qrURL, { width: 250 }, err => {
        if (err) return console.error(err);
        qrModal.style.display = 'block';
    });
}

// ================= PARTICIPANT MANAGEMENT =================
function loadParticipantEventSelect() {
    const select = document.getElementById('participantEventSelect');
    if (!select) return;
    select.innerHTML = '<option value="">Select Event</option>' +
        events.map(e => `<option value="${e.id}">${e.name}</option>`).join('');
}

function loadRecords() {
    const list = document.getElementById('recordList');
    const user = JSON.parse(localStorage.getItem('currentUser'));
    if (!list || !user || user.role !== 'official') return;

    const selectedEventId = document.getElementById('participantEventSelect')?.value;
    if (!selectedEventId) {
        list.innerHTML = '<p>Select an event to view participants.</p>';
        return;
    }

    const event = events.find(e => e.id == selectedEventId);
    const eventParticipants = participants[event.id] || [];

    list.innerHTML = `
        <div class="feature-card event-record">
            <h3>${event.name} (${event.date})</h3>
            ${eventParticipants.length === 0 ? '<p>No participants yet.</p>' : ''}
            <ul>
                ${eventParticipants.map(p => `<li>${p.name} - ${p.email}</li>`).join('')}
            </ul>
        </div>
    `;
}

document.getElementById('participantEventSelect')?.addEventListener('change', loadRecords);

// ================= REPORTS =================
function loadReports() {
    const select = document.getElementById('reportEventSelect');
    const user = JSON.parse(localStorage.getItem('currentUser'));
    if (!select || !user || user.role !== 'official') return;

    select.innerHTML = '<option value="">Select Event</option>' +
        events.map(e => `<option value="${e.id}">${e.name}</option>`).join('');
}

// ================= DOM READY =================
document.addEventListener('DOMContentLoaded', () => {
    const currentUser = JSON.parse(localStorage.getItem('currentUser'));
    if (!currentUser) window.location.href = 'login.html';

    const params = new URLSearchParams(window.location.search);
    const eventFromQR = params.get('event');

    if (eventFromQR) {
        if (!currentUser) {
            localStorage.setItem('pendingEventAttendance', eventFromQR);
            window.location.href = 'login.html';
        } else if (currentUser.role === 'resident') {
            if (!attendance[eventFromQR]) attendance[eventFromQR] = [];
            if (!attendance[eventFromQR].includes(currentUser.email)) {
                attendance[eventFromQR].push(currentUser.email);
                localStorage.setItem('attendance', JSON.stringify(attendance));
                document.getElementById('attendanceStatus').textContent = '✅ Attendance successfully recorded!';
                setTimeout(() => document.getElementById('attendanceStatus').textContent = '', 3000);
            } else {
                document.getElementById('attendanceStatus').textContent = '⚠️ Attendance already recorded.';
                setTimeout(() => document.getElementById('attendanceStatus').textContent = '', 3000);
            }
            window.location.href = 'dashboard.html#attendance';
        } else {
            alert('Only residents can record attendance.');
        }
        window.history.replaceState({}, document.title, window.location.pathname);
    }

    const eventForm = document.getElementById('eventForm');
    if (eventForm) {
        eventForm.addEventListener('submit', e => {
            e.preventDefault();
            if (!currentUser || currentUser.role !== 'official') return alert("Only officials can add events.");

            events.push({
                id: Date.now(),
                name: eventName.value,
                date: eventDate.value,
                desc: eventDesc.value
            });

            localStorage.setItem('events', JSON.stringify(events));
            loadEvents();
            loadAttendance();
            loadParticipantEventSelect();
            eventForm.reset();
        });
    }

    const recordForm = document.getElementById('recordForm');
    if (recordForm) {
        recordForm.addEventListener('submit', e => {
            e.preventDefault();
            if (!currentUser || currentUser.role !== 'official') return alert("Only officials can add participants.");

            const eventId = document.getElementById('participantEventSelect').value;
            const name = document.getElementById('participantName').value;
            const email = document.getElementById('participantEmail').value;
            if (!eventId) return alert("Select an event first.");

            if (!participants[eventId]) participants[eventId] = [];
            participants[eventId].push({ name, email });
            localStorage.setItem('participants', JSON.stringify(participants));

            loadRecords();
            recordForm.reset();
        });
    }

    const generateReportBtn = document.getElementById('generateReportBtn');
    if (generateReportBtn) {
        generateReportBtn.addEventListener('click', () => {
            const eventId = reportEventSelect.value;
            const output = reportOutput;
            if (!eventId) return output.innerHTML = '<p>Select an event.</p>';

            const event = events.find(e => e.id == eventId);
            const attendees = attendance[eventId] || [];
            output.innerHTML = `
                <h3>${event.name} (${event.date})</h3>
                <p>Total Attendees: ${attendees.length}</p>
                <ul>${attendees.map(a => `<li>${a}</li>`).join('')}</ul>
            `;
        });
    }

    loadEvents();
    loadAttendance();
    loadParticipantEventSelect();
    loadRecords();
    loadReports();
});

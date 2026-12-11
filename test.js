
    (function () {
        const allowedDomains = [
            "vivosports.live",
            "www.vivosports.live",
            "thwxhx.github.io"
        ];

        if (!allowedDomains.includes(window.location.hostname)) {
            document.documentElement.innerHTML = "";
            throw new Error("Unauthorized domain.");
        }
    })();

    let currentSportFilter = 'all';
    let currentDayFilter = 'today';

    const sportBtns = document.querySelectorAll('.sport-btn');
    sportBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            sportBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentSportFilter = btn.getAttribute('data-filter');
            applyFilters();
        });
    });

    const dayBtns = document.querySelectorAll('.day-btn');
    dayBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            dayBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentDayFilter = btn.getAttribute('data-filter');
            applyFilters();
        });
    });

    function convertTimesToLocal() {
        const cards = document.querySelectorAll('.match-card');
        cards.forEach(card => {
            const badge = card.querySelector('.status-badge');
            const timeText = card.querySelector('.score-text');
            if (!badge || !timeText) return;

            const kickoffTimeStr = badge.getAttribute('data-kickoff');
            if (!kickoffTimeStr) return;

            const kickoffTime = new Date(kickoffTimeStr);
            const localTime = kickoffTime.toLocaleTimeString('en-US', {
                hour: 'numeric',
                minute: '2-digit',
                hour12: true
            });
            timeText.textContent = localTime;
            timeText.setAttribute('data-original-time', localTime);
        });
    }

    function applyFilters() {
        const cards = document.querySelectorAll('.match-card');
        const emptyMessage = document.getElementById('empty-message');
        const now = new Date();

        // Shift both dates back five hours before comparing their local calendar days.
        const offset = 5 * 60 * 60 * 1000;
        const today = new Date(now.getTime() - offset);
        let visibleCount = 0;

        cards.forEach(card => {
            const sport = card.getAttribute('data-sport');
            const sportMatches = currentSportFilter === 'all' || currentSportFilter === sport;
            let dayMatches = false;

            const badge = card.querySelector('.status-badge');
            if (badge) {
                const kickoffTime = new Date(badge.getAttribute('data-kickoff'));
                const matchDay = new Date(kickoffTime.getTime() - offset);
                const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
                const matchStart = new Date(matchDay.getFullYear(), matchDay.getMonth(), matchDay.getDate());
                const days = Math.round((matchStart.getTime() - todayStart.getTime()) / (1000 * 3600 * 24));

                dayMatches = (currentDayFilter === 'today' && days === 0)
                    || (currentDayFilter === 'yesterday' && days === -1)
                    || (currentDayFilter === 'tomorrow' && days === 1);
            }

            if (sportMatches && dayMatches) {
                card.classList.remove('hidden');
                visibleCount++;
            } else {
                card.classList.add('hidden');
            }
        });

        if (visibleCount === 0) {
            emptyMessage.classList.remove('hidden');
        } else {
            emptyMessage.classList.add('hidden');
        }
    }

    function updateMatchTimers() {
        const badges = document.querySelectorAll('.timer-badge');
        const now = new Date().getTime();
        const matchDuration = 2 * 60 * 60 * 1000; // 2 hours in milliseconds

        badges.forEach(badge => {
            const kickoffTimeStr = badge.getAttribute('data-kickoff');
            if (!kickoffTimeStr) return;

            const kickoffTime = new Date(kickoffTimeStr).getTime();
            const timeDifference = kickoffTime - now;
            const timeText = badge.parentElement.querySelector('.score-text');

            if (timeDifference > 0) {
                // 1. MATCH IN THE FUTURE (COUNTDOWN)
                badge.classList.add('live');
                badge.classList.remove('live-active');
                if (timeText) {
                    timeText.style.display = 'block';
                    timeText.textContent = timeText.getAttribute('data-original-time');
                    timeText.style.color = 'var(--text-main)';
                }

                const hours = Math.floor(timeDifference / (1000 * 60 * 60));
                const minutes = Math.floor((timeDifference % (1000 * 60 * 60)) / (1000 * 60));
                const seconds = Math.floor((timeDifference % (1000 * 60)) / 1000);

                let displayText = "";
                if (hours > 0) displayText += (hours < 10 ? "0" + hours : hours) + ":";
                displayText += (minutes < 10 ? "0" + minutes : minutes) + ":";
                displayText += (seconds < 10 ? "0" + seconds : seconds);

                badge.textContent = displayText;

            } else if (timeDifference <= 0 && Math.abs(timeDifference) < matchDuration) {
                // 2. MATCH IS LIVE (WITHIN 2 HOURS OF KICKOFF)
                badge.textContent = "Live Now";
                badge.classList.remove('live');
                badge.classList.add('live-active');
                if (timeText) {
                    timeText.style.display = 'block';
                    timeText.textContent = "Match Started";
                    timeText.style.color = 'var(--text-main)';
                }

            } else {
                // 3. MATCH IS FINISHED (AFTER 2 HOURS)
                badge.textContent = "Full Time";
                badge.classList.remove('live', 'live-active');
                badge.classList.remove('timer-badge'); // Stop calculating for this match
                if (timeText) {
                    timeText.style.display = 'none';
                }
            }
        });
    }

    function sortMatches() {
        const list = document.querySelector('.match-list');
        if (!list) return;

        const cards = Array.from(list.querySelectorAll('.match-card'));
        cards.sort((a, b) => {
            const badgeA = a.querySelector('.status-badge');
            const badgeB = b.querySelector('.status-badge');

            function priority(badge) {
                if (badge && badge.classList.contains('live-active')) return 3;
                if (badge && badge.classList.contains('live')) return 2;
                return 1;
            }

            const priorityA = priority(badgeA);
            const priorityB = priority(badgeB);
            if (priorityA !== priorityB) return priorityB - priorityA;

            const timeA = badgeA ? new Date(badgeA.getAttribute('data-kickoff') || 0).getTime() : 0;
            const timeB = badgeB ? new Date(badgeB.getAttribute('data-kickoff') || 0).getTime() : 0;
            return timeA - timeB;
        });
        cards.forEach(card => list.appendChild(card));
    }

    convertTimesToLocal();
    updateMatchTimers();
    sortMatches();
    applyFilters();
    setInterval(updateMatchTimers, 1000);

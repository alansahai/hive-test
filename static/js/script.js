document.addEventListener("DOMContentLoaded", () => {
    'use strict';

    // 0. LOADER LOGIC (NEW)
    const loader = document.getElementById("loader");
    if (loader) {
        // Wait 1000ms (1 second) then fade out
        setTimeout(() => {
            loader.classList.add("loader-hidden");

            // Remove from DOM entirely after transition ends to save memory
            loader.addEventListener("transitionend", () => {
                if (loader.parentNode) {
                    loader.parentNode.removeChild(loader);
                }
            });
        }, 1000);
    }

    // 1. AUTO-INJECT CURSOR (Fixes missing cursor on other pages)
    if (!document.querySelector("[data-cursor-dot]")) {
        const dot = document.createElement("div");
        dot.className = "cursor-dot";
        dot.setAttribute("data-cursor-dot", "");

        const outline = document.createElement("div");
        outline.className = "cursor-outline";
        outline.setAttribute("data-cursor-outline", "");

        document.body.prepend(outline);
        document.body.prepend(dot);
    }

    // 2. Custom Cursor Logic
    if (window.matchMedia("(pointer: fine)").matches) {
        const dot = document.querySelector("[data-cursor-dot]");
        const outline = document.querySelector("[data-cursor-outline]");

        if (dot && outline) {
            window.addEventListener("mousemove", (e) => {
                const posX = e.clientX;
                const posY = e.clientY;
                dot.style.left = `${posX}px`;
                dot.style.top = `${posY}px`;
                outline.animate({
                    left: `${posX}px`,
                    top: `${posY}px`
                }, { duration: 250, fill: "forwards" });
            });

            // Hover effects
            const interactables = document.querySelectorAll('a, button, input, textarea, .card, select');
            interactables.forEach(el => {
                el.addEventListener('mouseenter', () => {
                    outline.style.backgroundColor = 'rgba(255, 215, 0, 0.2)';
                });
                el.addEventListener('mouseleave', () => {
                    outline.style.backgroundColor = 'transparent';
                });
            });
        }
    }

    // 3. Mobile Menu & Other Scripts (Preserved)
    const hamburger = document.querySelector(".hamburger");
    const navMenu = document.querySelector(".nav-menu");

    if (hamburger && navMenu) {
        hamburger.addEventListener("click", () => {
            const isActive = hamburger.classList.toggle("active");
            navMenu.classList.toggle("active");
            hamburger.setAttribute("aria-expanded", isActive);
        });
        document.querySelectorAll(".nav-link").forEach(link => {
            link.addEventListener("click", () => {
                hamburger.classList.remove("active");
                navMenu.classList.remove("active");
            });
        });
    }

    // Scroll Animations
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add("visible");
                if (entry.target.classList.contains("counter")) {
                    startCounter(entry.target);
                    observer.unobserve(entry.target);
                }
            }
        });
    }, { threshold: 0.1 });
    document.querySelectorAll(".fade-in-up, .fade-in, .counter").forEach(el => observer.observe(el));

    function startCounter(el) {
        const target = +el.getAttribute("data-target");
        const count = +el.innerText;
        const increment = target / 50;
        if (count < target) {
            el.innerText = Math.ceil(count + increment);
            setTimeout(() => startCounter(el), 30);
        } else {
            el.innerText = target + "+";
        }
    }

    // Tab Logic
    window.openTab = function (evt, tabName) {
        const tabcontent = document.getElementsByClassName("tab-content");
        for (let i = 0; i < tabcontent.length; i++) {
            tabcontent[i].classList.remove("active");
            tabcontent[i].style.display = "none";
        }
        const tablinks = document.getElementsByClassName("tab-btn");
        for (let i = 0; i < tablinks.length; i++) {
            tablinks[i].classList.remove("active");
        }
        const target = document.getElementById(tabName);
        if (target) {
            target.style.display = "block";
            setTimeout(() => target.classList.add("active"), 10);
        }
        if (evt.currentTarget) evt.currentTarget.classList.add("active");
    };
});
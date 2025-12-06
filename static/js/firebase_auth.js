import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import {
    getAuth,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

// --- CONFIGURATION ---
// REPLACE THIS with your actual Firebase Console Config
const firebaseConfig = {
    apiKey: "AIzaSyC9ka7GvqYnhS9quLN5FaC9jCFEwb-wiwY",
    authDomain: "hive-testing-4682a.firebaseapp.com",
    projectId: "hive-testing-4682a",
    storageBucket: "hive-testing-4682a.firebasestorage.app",
    messagingSenderId: "635354355234",
    appId: "1:635354355234:web:3d53d0506d4a739733dc7b",
    measurementId: "G-3CMQ41KFQT"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

document.addEventListener("DOMContentLoaded", () => {

    // --- 1. STUDENT LOGIN LOGIC ---
    const studentForm = document.querySelector("#student form");
    if (studentForm) {
        studentForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const btn = studentForm.querySelector("button");
            const originalText = btn.innerText;
            btn.innerText = "Processing...";
            btn.disabled = true;

            // Get inputs
            const registerNo = studentForm.querySelector("input[type='text']").value.trim();
            const password = studentForm.querySelector("input[type='password']").value;

            // STRATEGY: Create a synthetic email for students
            // User enters "717821F100" -> We auth with "717821F100@hive.student"
            const syntheticEmail = `${registerNo}@hive.student`;

            try {
                const userCredential = await signInWithEmailAndPassword(auth, syntheticEmail, password);
                console.log("Student Logged In:", userCredential.user);
                window.location.href = "student_dashboard.html";
            } catch (error) {
                console.error(error);
                alert("Login Failed: " + error.message);
                btn.innerText = originalText;
                btn.disabled = false;
            }
        });
    }

    // --- 2. FACULTY LOGIN LOGIC ---
    const facultyForm = document.querySelector("#faculty form");
    if (facultyForm) {
        facultyForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const btn = facultyForm.querySelector("button");
            btn.innerText = "Verifying...";
            btn.disabled = true;

            const email = facultyForm.querySelector("input[type='email']").value.trim();
            const password = facultyForm.querySelector("input[type='password']").value;

            try {
                const userCredential = await signInWithEmailAndPassword(auth, email, password);
                console.log("Faculty Logged In:", userCredential.user);
                window.location.href = "faculty_dashboard.html";
            } catch (error) {
                console.error(error);
                alert("Authentication Failed: " + error.message);
                btn.innerText = "Login";
                btn.disabled = false;
            }
        });
    }

    // --- 3. AUTH STATE LISTENER (Global) ---
    onAuthStateChanged(auth, (user) => {
        if (user) {
            console.log("User is signed in:", user.email);
            // Optional: Redirect to dashboard if they are on login page
            if (window.location.pathname.includes("login.html")) {
                // Check email domain to decide dashboard?
                if (user.email.includes("@hive.student")) {
                    window.location.href = "student_dashboard.html";
                } else {
                    window.location.href = "faculty_dashboard.html";
                }
            }
        } else {
            console.log("User is signed out");
            // Optional: Kick out of dashboards if not logged in
            if (window.location.pathname.includes("dashboard")) {
                window.location.href = "login.html";
            }
        }
    });

    // Make logout global so onclick="logout()" works in HTML
    window.logout = () => {
        signOut(auth).then(() => {
            window.location.href = "index.html";
        });
    };
});
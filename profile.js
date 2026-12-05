// ============================================
// WROM GPT - USER PROFILE
// Asks new users for name, country, birthday and job
// right after login. Editable later in Settings.
// Load AFTER auth.js and actions.js
// ============================================

(function () {
    "use strict";

    const MIN_AGE = 13;

    // ---------- helpers ----------

    function currentUserId() {
        try { return typeof cloudUserId !== "undefined" ? cloudUserId : null; }
        catch (e) { return null; }
    }

    function ageFrom(dateString) {

        const birth = new Date(dateString + "T00:00:00");

        if (isNaN(birth.getTime())) return null;

        const now = new Date();

        let age = now.getFullYear() - birth.getFullYear();
        const monthDiff = now.getMonth() - birth.getMonth();

        if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) age--;

        return age;
    }

    function countryList() {

        const fallback = ["Sri Lanka", "India", "Maldives", "United Kingdom", "United States",
            "Australia", "Canada", "Singapore", "United Arab Emirates", "Other"];

        try {
            const names = new Intl.DisplayNames(["en"], { type: "region" });
            const skip = new Set(["EU", "UN", "EZ", "XA", "XB", "ZZ", "QO", "AC", "CP", "DG", "EA", "IC", "TA"]);
            const out = [];

            for (let i = 65; i <= 90; i++) {
                for (let j = 65; j <= 90; j++) {

                    const code = String.fromCharCode(i, j);

                    if (skip.has(code)) continue;

                    let name = "";

                    try { name = names.of(code); } catch (e) { continue; }

                    if (name && name !== code && !/unknown region/i.test(name)) out.push(name);
                }
            }

            const list = Array.from(new Set(out)).sort((a, b) => a.localeCompare(b));

            return list.length > 50 ? list : fallback;

        } catch (e) {
            return fallback;
        }
    }

    // ---------- load / save ----------

    async function loadProfile(uid) {

        const { data, error } = await sb
            .from("wrom_profiles")
            .select("full_name, birthday, country, job")
            .eq("user_id", uid)
            .maybeSingle();

        if (error) throw error;

        return data;
    }

    async function saveProfile(uid, values) {

        const { error } = await sb.from("wrom_profiles").upsert({
            user_id: uid,
            full_name: values.full_name,
            birthday: values.birthday || null,
            country: values.country,
            job: values.job || null,
            updated_at: new Date().toISOString()
        });

        if (error) throw error;
    }

    // ---------- dialog ----------

    function field(labelText, element, hint) {

        const wrap = document.createElement("div");
        wrap.style.cssText = "margin-bottom:13px;";

        const label = document.createElement("div");
        label.textContent = labelText;
        label.style.cssText = "font-size:12px;font-weight:bold;color:#a2ffc4;margin-bottom:6px;";

        element.style.cssText =
            "width:100%;padding:13px 14px;border-radius:12px;outline:none;font-size:14px;" +
            "background:#0a1710;border:1px solid rgba(160,255,190,.14);color:#f2fff6;" +
            "font-family:inherit;color-scheme:dark;";

        wrap.appendChild(label);
        wrap.appendChild(element);

        if (hint) {
            const small = document.createElement("div");
            small.textContent = hint;
            small.style.cssText = "font-size:11px;color:#8ba697;margin-top:5px;line-height:1.5;";
            wrap.appendChild(small);
        }

        return wrap;
    }

    function openProfileDialog(existing, mandatory, prefillName) {

        if (document.getElementById("profileDialog")) return;

        const overlay = document.createElement("div");
        overlay.id = "profileDialog";
        overlay.style.cssText =
            "position:fixed;inset:0;z-index:6500;display:flex;align-items:flex-start;" +
            "justify-content:center;padding:18px;background:rgba(3,9,6,.94);overflow-y:auto;";

        const box = document.createElement("div");
        box.style.cssText =
            "width:100%;max-width:420px;margin:auto;padding:24px 20px;border-radius:22px;" +
            "background:#0d1913;border:1px solid rgba(54,230,138,.3);color:#f2fff6;";

        const title = document.createElement("div");
        title.textContent = mandatory ? "Welcome to WROM GPT" : "My profile";
        title.style.cssText = "font-size:18px;font-weight:bold;color:#a2ffc4;margin-bottom:6px;";

        const intro = document.createElement("div");
        intro.textContent = mandatory
            ? "Tell us a little about you so WROM GPT can talk to you in a more personal way."
            : "Update your details any time.";
        intro.style.cssText = "font-size:12px;line-height:1.7;color:#8ba697;margin-bottom:16px;";

        box.appendChild(title);
        box.appendChild(intro);

        // name
        const nameInput = document.createElement("input");
        nameInput.type = "text";
        nameInput.maxLength = 60;
        nameInput.placeholder = "Your name";
        nameInput.autocomplete = "name";
        nameInput.value = (existing && existing.full_name) || prefillName || "";
        box.appendChild(field("Name *", nameInput));

        // country
        const countrySelect = document.createElement("select");

        const blank = document.createElement("option");
        blank.value = "";
        blank.textContent = "Select your country";
        countrySelect.appendChild(blank);

        countryList().forEach(name => {
            const option = document.createElement("option");
            option.value = name;
            option.textContent = name;
            countrySelect.appendChild(option);
        });

        countrySelect.value = (existing && existing.country) || "";

        if (!countrySelect.value && !(existing && existing.country)) {
            const lk = Array.from(countrySelect.options).find(o => o.value === "Sri Lanka");
            if (lk && mandatory) countrySelect.value = "Sri Lanka";
        }

        box.appendChild(field("Country *", countrySelect));

        // birthday
        const birthdayInput = document.createElement("input");
        birthdayInput.type = "date";
        birthdayInput.min = "1900-01-01";
        birthdayInput.max = new Date().toISOString().slice(0, 10);
        birthdayInput.value = (existing && existing.birthday) || "";
        box.appendChild(field("Birthday (optional)", birthdayInput,
            "Used only to know your age. For users under " + MIN_AGE + " the birthday is not saved."));

        // job
        const jobInput = document.createElement("input");
        jobInput.type = "text";
        jobInput.maxLength = 80;
        jobInput.placeholder = "e.g. Student, Developer, Teacher";
        jobInput.value = (existing && existing.job) || "";
        box.appendChild(field("Job / what you do (optional)", jobInput));

        const privacy = document.createElement("div");
        privacy.textContent =
            "Your details are stored securely, used to personalise your AI answers, " +
            "and can be seen by the WROM GPT admin. You can change them any time in Settings.";
        privacy.style.cssText = "font-size:11px;line-height:1.6;color:#8ba697;margin:4px 2px 14px;";
        box.appendChild(privacy);

        const message = document.createElement("div");
        message.style.cssText = "min-height:16px;font-size:12px;color:#ff7b7b;margin-bottom:10px;text-align:center;";
        box.appendChild(message);

        const buttons = document.createElement("div");
        buttons.style.cssText = "display:flex;gap:10px;";

        const save = document.createElement("button");
        save.type = "button";
        save.textContent = mandatory ? "Continue" : "Save";
        save.style.cssText =
            "flex:1;padding:14px;border-radius:12px;background:#36e68a;color:#06140b;" +
            "font-weight:bold;font-size:14px;";

        save.onclick = async () => {

            const full_name = nameInput.value.trim().replace(/\s+/g, " ");
            const country = countrySelect.value;
            let birthday = birthdayInput.value;
            let birthdaySkipped = false;
            const job = jobInput.value.trim().replace(/\s+/g, " ");

            message.style.color = "#ff7b7b";

            if (full_name.length < 2) { message.textContent = "Please enter your name."; return; }
            if (!country) { message.textContent = "Please select your country."; return; }

            if (birthday) {
                const age = ageFrom(birthday);

                if (age === null || age < 0 || age > 120) {
                    message.textContent = "Please enter a valid birthday.";
                    return;
                }

                // younger users can use WROM GPT, but we do not keep their birthday
                if (age < MIN_AGE) {
                    birthday = "";
                    birthdaySkipped = true;
                }
            }

            save.disabled = true;
            message.style.color = "#a2ffc4";
            message.textContent = "Saving...";

            try {
                const uid = currentUserId();

                await saveProfile(uid, { full_name, birthday, country, job });

                window.WROM_PROFILE = { full_name, birthday, country, job };

                overlay.remove();
                showNotice(birthdaySkipped
                    ? "Profile saved. Your birthday was not stored."
                    : "Profile saved.");

            } catch (error) {
                save.disabled = false;
                message.style.color = "#ff7b7b";
                message.textContent = /relation|does not exist|schema cache/i.test(error.message || "")
                    ? "Profile table is not set up yet (run profiles-setup.sql in Supabase)."
                    : "Could not save: " + (error.message || "error");
            }
        };

        buttons.appendChild(save);

        if (!mandatory) {
            const cancel = document.createElement("button");
            cancel.type = "button";
            cancel.textContent = "Cancel";
            cancel.style.cssText =
                "padding:14px 18px;border-radius:12px;background:transparent;color:#8ba697;" +
                "border:1px solid rgba(160,255,190,.18);font-size:13px;";
            cancel.onclick = () => overlay.remove();
            buttons.appendChild(cancel);
        }

        box.appendChild(buttons);
        overlay.appendChild(box);
        document.body.appendChild(overlay);
    }

    // ---------- ask once after login ----------

    let checkedFor = null;

    setInterval(async () => {

        const uid = currentUserId();

        if (!uid || uid === checkedFor) return;

        checkedFor = uid;

        try {
            const profile = await loadProfile(uid);

            if (profile && profile.full_name) {
                window.WROM_PROFILE = profile;
                return;
            }

            // Google users already have a name we can pre-fill
            let prefill = "";

            try {
                const { data } = await sb.auth.getSession();
                const meta = data.session && data.session.user.user_metadata;
                prefill = (meta && (meta.full_name || meta.name)) || "";
            } catch (e) {}

            openProfileDialog(null, true, prefill);

        } catch (error) {
            // table missing or offline: do not block the app
            console.warn("Profile check skipped:", error.message || error);
        }

    }, 1000);

    // ---------- Settings button ----------

    const settingsPanel = document.getElementById("settingsPanel");

    if (settingsPanel) {

        const button = document.createElement("button");
        button.type = "button";
        button.textContent = "My profile";

        button.onclick = async () => {

            document.querySelectorAll(".side-panel").forEach(p => p.classList.remove("show"));

            try {
                const uid = currentUserId();
                const profile = window.WROM_PROFILE || (uid ? await loadProfile(uid) : null);
                openProfileDialog(profile, false, "");
            } catch (error) {
                openProfileDialog(null, false, "");
            }
        };

        settingsPanel.insertBefore(button, settingsPanel.children[1] || null);
    }

})();

// ======= STATE MANAGEMENT =======
const STORAGE_KEY = 'profit_data_v1';

const defaultState = {
    plan: {
        0: { isRest: false, exercises: [] }, // Sunday
        1: { isRest: false, exercises: [] }, // Monday
        2: { isRest: false, exercises: [] }, // Tuesday
        3: { isRest: false, exercises: [] }, // Wednesday
        4: { isRest: false, exercises: [] }, // Thursday
        5: { isRest: false, exercises: [] }, // Friday
        6: { isRest: true, exercises: [] }   // Saturday
    },
    history: [], // { date: string, type: 'workout'|'weight', data: any }
    userConfig: {
        height: null,
        age: null,
        weights: [], // { date: string, weight: number }
        nutritionGoals: { calories: 2000, protein: 150, carbs: 200, fat: 70, water: 2.5 }
    },
    nutritionLog: {}, // { 'YYYY-MM-DD': { meals: [ {id, name, cals, prot, carb, fat} ], water: 0 } }
    favoriteMeals: [], // [ {id, name, cals, prot, carb, fat} ]
    streak: 0,
    totalWorkouts: 0
};

let state = JSON.parse(localStorage.getItem(STORAGE_KEY)) || defaultState;

// Upgrade old state shape if needed
if (!state.userConfig) state.userConfig = { height: null, age: null, weights: [] };
if (!state.userConfig.nutritionGoals) {
    state.userConfig.nutritionGoals = { calories: 2000, protein: 150, carbs: 200, fat: 70, water: 2.5 };
} else if (state.userConfig.nutritionGoals.water === undefined) {
    state.userConfig.nutritionGoals.water = 2.5;
}

if (!state.nutritionLog) {
    state.nutritionLog = {};
} else {
    for (let key in state.nutritionLog) {
        if (Array.isArray(state.nutritionLog[key])) {
            state.nutritionLog[key] = { meals: state.nutritionLog[key], water: 0 };
        }
    }
}

if (!state.favoriteMeals) {
    state.favoriteMeals = [];
}

if (state.streak === undefined) state.streak = 0;
if (state.totalWorkouts === undefined) state.totalWorkouts = state.history.filter(h => h.type === 'workout').length || 0;

function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    app.renderAll();
}

// ======= GLOBALS & HELPERS =======
const daysMap = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
let currentPlannerDay = new Date().getDay();
let currentTrackerDay = new Date().getDay();
let currentNutritionDate = new Date(); // Using full date objects for nutrition history
let trackerActiveExercises = [];

function generateId() {
    return Math.random().toString(36).substr(2, 9);
}

function formatDate(date) {
    return date.toISOString().split('T')[0];
}

// ======= APP LOGIC =======
const app = {
    init: function () {
        this.cacheDOM();
        this.bindEvents();

        // Initial render
        this.renderPlannerDays();
        this.renderAll();

        // Start on Planner (or Tracker if today has a workout)
        const todayHasWorkout = !state.plan[currentTrackerDay].isRest && state.plan[currentTrackerDay].exercises.length > 0;
        if (todayHasWorkout) {
            this.switchTab('tracker');
        } else {
            this.switchTab('planner');
        }
    },

    cacheDOM: function () {
        this.navItems = document.querySelectorAll('.nav-item');
        this.views = document.querySelectorAll('.view');

        // Planner
        this.plannerSlider = document.querySelector('.days-slider');
        this.plannerDayTitle = document.getElementById('planner-selected-day-title');
        this.restCheckbox = document.getElementById('rest-day-checkbox');
        this.plannerExerciseList = document.getElementById('planner-exercise-list');
        this.btnAddExercise = document.getElementById('btn-add-exercise');
        this.restMessage = document.getElementById('rest-day-message');
        this.exerciseListContainer = document.getElementById('exercise-list-container');

        // Tracker
        this.trackerDayTitle = document.getElementById('tracker-day-title');
        this.trackerDaysSlider = document.querySelector('.tracker-days-slider');
        this.trackerExerciseCount = document.getElementById('tracker-exercise-count');
        this.trackerExerciseList = document.getElementById('tracker-exercise-list');
        this.progressBar = document.getElementById('workout-progress');
        this.btnFinishWorkout = document.getElementById('btn-finish-workout');
        this.trackerEmptyState = document.getElementById('tracker-empty-state');

        // Analytics
        this.bmiHeight = document.getElementById('bmi-height');
        this.bmiAge = document.getElementById('bmi-age');
        this.bmiValue = document.getElementById('bmi-value');
        this.bmiStatus = document.getElementById('bmi-status');
        this.btnAddWeight = document.getElementById('btn-add-weight');
        this.weightHistoryList = document.getElementById('weight-history-list');
        this.exerciseProgressList = document.getElementById('exercise-progress-list');

        // Modals
        this.modalAddExercise = document.getElementById('modal-add-exercise');
        this.btnCloseExecModal = document.getElementById('btn-close-exercise-modal');
        this.btnSaveExercise = document.getElementById('btn-save-exercise');

        this.modalLogWeight = document.getElementById('modal-log-weight');
        this.btnCloseWeightModal = document.getElementById('btn-close-weight-modal');
        this.btnSaveBodyWeight = document.getElementById('btn-save-body-weight');

        // Nutrition
        this.nutritionDayTitle = document.getElementById('nutrition-day-title');
        this.btnPrevNutritionDay = document.getElementById('btn-prev-nutrition-day');
        this.btnNextNutritionDay = document.getElementById('btn-next-nutrition-day');
        this.nutritionDaysSlider = document.querySelector('.nutrition-days-slider');
        this.dailyMealsList = document.getElementById('daily-meals-list');

        this.btnNutritionSettings = document.getElementById('btn-nutrition-settings');
        this.btnAddMeal = document.getElementById('btn-add-meal');
        this.btnFavoriteMeals = document.getElementById('btn-favorite-meals');

        // Nutrition Modals
        this.modalNutritionGoals = document.getElementById('modal-nutrition-goals');
        this.btnCloseNutritionGoals = document.getElementById('btn-close-nutrition-goals');
        this.btnSaveNutritionGoals = document.getElementById('btn-save-nutrition-goals');

        this.modalAddMeal = document.getElementById('modal-add-meal');
        this.btnCloseAddMeal = document.getElementById('btn-close-add-meal');
        this.btnSaveMeal = document.getElementById('btn-save-meal');

        this.modalEditMeal = document.getElementById('modal-edit-meal');
        this.btnCloseEditMeal = document.getElementById('btn-close-edit-meal');
        this.btnUpdateMeal = document.getElementById('btn-update-meal');

        this.modalFavoriteMeals = document.getElementById('modal-favorite-meals');
        this.btnCloseFavMeals = document.getElementById('btn-close-fav-meals');
        this.favoriteMealsList = document.getElementById('favorite-meals-list');
        this.inputSearchFavMeals = document.getElementById('input-search-fav-meals');

        // Nutrition Calculator
        this.calcInputs = [
            document.getElementById('calc-cals-100'),
            document.getElementById('calc-prot-100'),
            document.getElementById('calc-carb-100'),
            document.getElementById('calc-fat-100'),
            document.getElementById('calc-amount')
        ];
        this.btnCalcAddMeal = document.getElementById('btn-calc-add-meal');

        // Nav
        this.navItems = document.querySelectorAll('.nav-item');
        this.views = document.querySelectorAll('.view');
    },

    bindEvents: function () {
        // Navigation
        this.navItems.forEach(item => {
            item.addEventListener('click', (e) => {
                const target = e.currentTarget.dataset.target;
                this.switchTab(target);
            });
        });

        // Planner
        this.restCheckbox.addEventListener('change', (e) => {
            state.plan[currentPlannerDay].isRest = e.target.checked;
            saveState();
        });

        this.btnAddExercise.addEventListener('click', () => {
            this.openModal(this.modalAddExercise);
        });

        this.btnCloseExecModal.addEventListener('click', () => {
            this.closeModal(this.modalAddExercise);
        });

        this.btnSaveExercise.addEventListener('click', () => {
            const name = document.getElementById('input-exercise-name').value;
            const sets = document.getElementById('input-exercise-sets').value;
            const reps = document.getElementById('input-exercise-reps').value;

            if (!name) { alert('אנא הזן שם תרגיל'); return; }

            state.plan[currentPlannerDay].exercises.push({
                id: generateId(),
                name,
                sets: parseInt(sets),
                reps
            });

            // Clear inputs
            document.getElementById('input-exercise-name').value = '';
            document.getElementById('input-exercise-sets').value = '3';
            document.getElementById('input-exercise-reps').value = '10-12';

            this.closeModal(this.modalAddExercise);
            saveState();
        });

        // Tracker
        document.addEventListener('click', (e) => {
            // Handle set completion checkmark
            if (e.target.closest('.btn-check-set')) {
                const btn = e.target.closest('.btn-check-set');
                btn.classList.toggle('completed');
                this.updateProgressBar();
            }

            // Handle accordion toggle
            if (e.target.closest('.track-item-header')) {
                const header = e.target.closest('.track-item-header');
                const item = header.closest('.track-item');
                item.classList.toggle('open');
            }
        });

        if (this.btnFinishWorkout) {
            this.btnFinishWorkout.addEventListener('click', () => {
                this.finishWorkout();
            });
        }

        // Analytics
        const btnResetDashboard = document.getElementById('btn-reset-dashboard');
        if (btnResetDashboard) {
            btnResetDashboard.addEventListener('click', () => {
                if (confirm('האם אתה בטוח שברצונך לאפס את כל נתוני המעקב? שקילות עבר ורצף האימונים יימחקו לצמיתות.')) {
                    state.history = [];
                    state.streak = 0;
                    state.totalWorkouts = 0;
                    state.lastWorkoutDate = null;
                    state.userConfig.weights = [];
                    saveState();
                    alert('הנתונים אופסו בהצלחה!');
                }
            });
        }

        [this.bmiHeight, this.bmiAge].forEach(input => {
            input.addEventListener('input', () => {
                state.userConfig.height = this.bmiHeight.value;
                state.userConfig.age = this.bmiAge.value;
                saveState();
            });
        });

        this.btnAddWeight.addEventListener('click', () => {
            this.openModal(this.modalLogWeight);
        });

        this.btnCloseWeightModal.addEventListener('click', () => {
            this.closeModal(this.modalLogWeight);
        });

        this.btnSaveBodyWeight.addEventListener('click', () => {
            const weight = parseFloat(document.getElementById('input-body-weight').value);
            if (isNaN(weight)) { alert('אנא הזן משקל תקין'); return; }

            state.userConfig.weights.push({
                date: formatDate(new Date()),
                weight: weight
            });

            document.getElementById('input-body-weight').value = '';
            this.closeModal(this.modalLogWeight);
            saveState();
        });

        // Nutrition Events
        if (this.btnNutritionSettings) {
            this.btnNutritionSettings.addEventListener('click', () => {
                document.getElementById('input-goal-cals').value = state.userConfig.nutritionGoals.calories || 2000;
                document.getElementById('input-goal-prot').value = state.userConfig.nutritionGoals.protein || 150;
                document.getElementById('input-goal-carb').value = state.userConfig.nutritionGoals.carbs || 200;
                document.getElementById('input-goal-fat').value = state.userConfig.nutritionGoals.fat || 70;
                document.getElementById('input-goal-water').value = state.userConfig.nutritionGoals.water || 2.5;
                this.openModal(this.modalNutritionGoals);
            });
        }

        if (this.btnPrevNutritionDay) {
            this.btnPrevNutritionDay.addEventListener('click', () => {
                currentNutritionDate.setDate(currentNutritionDate.getDate() - 1);
                this.renderNutrition();
            });
        }

        if (this.btnNextNutritionDay) {
            this.btnNextNutritionDay.addEventListener('click', () => {
                currentNutritionDate.setDate(currentNutritionDate.getDate() + 1);
                this.renderNutrition();
            });
        }

        if (this.btnCloseNutritionGoals) this.btnCloseNutritionGoals.addEventListener('click', () => this.closeModal(this.modalNutritionGoals));

        if (this.btnSaveNutritionGoals) {
            this.btnSaveNutritionGoals.addEventListener('click', () => {
                state.userConfig.nutritionGoals = {
                    calories: parseInt(document.getElementById('input-goal-cals').value) || 2000,
                    protein: parseInt(document.getElementById('input-goal-prot').value) || 150,
                    carbs: parseInt(document.getElementById('input-goal-carb').value) || 200,
                    fat: parseInt(document.getElementById('input-goal-fat').value) || 70,
                    water: parseFloat(document.getElementById('input-goal-water').value) || 2.5
                };
                this.closeModal(this.modalNutritionGoals);
                saveState();
            });
        }

        if (this.btnAddMeal) {
            this.btnAddMeal.addEventListener('click', () => {
                this.openModal(this.modalAddMeal);
            });
        }

        if (this.btnCloseAddMeal) this.btnCloseAddMeal.addEventListener('click', () => this.closeModal(this.modalAddMeal));

        if (this.btnSaveMeal) {
            this.btnSaveMeal.addEventListener('click', () => {
                const name = document.getElementById('input-meal-name').value;
                const cals = parseInt(document.getElementById('input-meal-cals').value) || 0;
                const prot = parseInt(document.getElementById('input-meal-prot').value) || 0;
                const carb = parseInt(document.getElementById('input-meal-carb').value) || 0;
                const fat = parseInt(document.getElementById('input-meal-fat').value) || 0;
                const saveFav = document.getElementById('input-meal-save-fav').checked;

                if (!name) { alert('אנא הזן שם ארוחה'); return; }

                const mealData = { id: generateId(), name, cals, prot, carb, fat };

                // Save to current date log
                const dateKey = formatDate(currentNutritionDate);
                if (!state.nutritionLog[dateKey]) { state.nutritionLog[dateKey] = { meals: [], water: 0 }; }
                state.nutritionLog[dateKey].meals.push(mealData);

                if (saveFav) {
                    state.favoriteMeals.push({ ...mealData, id: generateId() });
                }

                // Clear inputs
                document.getElementById('input-meal-name').value = '';
                document.getElementById('input-meal-cals').value = '';
                document.getElementById('input-meal-prot').value = '';
                document.getElementById('input-meal-carb').value = '';
                document.getElementById('input-meal-fat').value = '';
                document.getElementById('input-meal-save-fav').checked = false;

                this.closeModal(this.modalAddMeal);
                saveState();
            });
        }

        if (this.btnCloseEditMeal) this.btnCloseEditMeal.addEventListener('click', () => this.closeModal(this.modalEditMeal));

        if (this.btnUpdateMeal) {
            this.btnUpdateMeal.addEventListener('click', () => {
                const idx = parseInt(document.getElementById('edit-meal-idx').value);
                const name = document.getElementById('edit-meal-name').value;
                const cals = parseInt(document.getElementById('edit-meal-cals').value) || 0;
                const prot = parseInt(document.getElementById('edit-meal-prot').value) || 0;
                const carb = parseInt(document.getElementById('edit-meal-carb').value) || 0;
                const fat = parseInt(document.getElementById('edit-meal-fat').value) || 0;

                if (!name) { alert('אנא הזן שם ארוחה'); return; }

                const dateKey = formatDate(currentNutritionDate);
                if (state.nutritionLog[dateKey] && state.nutritionLog[dateKey].meals[idx]) {
                    state.nutritionLog[dateKey].meals[idx] = {
                        ...state.nutritionLog[dateKey].meals[idx],
                        name, cals, prot, carb, fat
                    };
                    this.closeModal(this.modalEditMeal);
                    saveState();
                }
            });
        }

        if (this.btnFavoriteMeals) {
            this.btnFavoriteMeals.addEventListener('click', () => {
                if (this.inputSearchFavMeals) this.inputSearchFavMeals.value = '';
                this.renderFavoriteMealsModal();
                this.openModal(this.modalFavoriteMeals);
            });
        }

        if (this.btnCloseFavMeals) this.btnCloseFavMeals.addEventListener('click', () => this.closeModal(this.modalFavoriteMeals));

        if (this.inputSearchFavMeals) {
            this.inputSearchFavMeals.addEventListener('input', (e) => {
                this.renderFavoriteMealsModal(e.target.value.toLowerCase());
            });
        }

        // Water Add/Remove Event handling inside the container (delegation)
        document.addEventListener('click', (e) => {
            const addWaterBtn = e.target.closest('#btn-add-water');
            const removeWaterBtn = e.target.closest('#btn-remove-water');

            if (addWaterBtn || removeWaterBtn) {
                const dateKey = formatDate(currentNutritionDate);
                if (!state.nutritionLog[dateKey]) { state.nutritionLog[dateKey] = { meals: [], water: 0 }; }

                if (addWaterBtn) {
                    state.nutritionLog[dateKey].water += 0.5;
                } else if (removeWaterBtn) {
                    state.nutritionLog[dateKey].water = Math.max(0, state.nutritionLog[dateKey].water - 0.5);
                }

                saveState();

                // Optimized update (avoid full re-render if possible)
                const goals = state.userConfig.nutritionGoals;
                const water = state.nutritionLog[dateKey].water;

                const waterCurrentEl = document.getElementById('water-current');
                const waterGoalEl = document.getElementById('water-goal');
                const waterBarEl = document.getElementById('water-bar');
                const waterRemainingEl = document.getElementById('water-remaining');

                if (waterCurrentEl) waterCurrentEl.textContent = water;

                if (waterGoalEl && waterBarEl && waterRemainingEl && goals) {
                    const goal = goals.water || 2.5;
                    let pct = goal > 0 ? (water / goal) * 100 : 0;
                    if (pct > 100) pct = 100;
                    waterBarEl.style.width = `${pct}%`;

                    let remaining = goal - water;
                    if (remaining > 0) {
                        waterRemainingEl.innerHTML = `${remaining.toFixed(1)}L נותר <i class="fa-solid fa-droplet" style="color:#00e1ff"></i>`;
                        waterRemainingEl.style.color = 'var(--text-muted)';
                    } else {
                        waterRemainingEl.textContent = `היעד הושלם!`;
                        waterRemainingEl.style.color = 'var(--primary)';
                    }
                }
            }
        });

        // Nutrition Calculator Logic
        this.calcInputs.forEach(input => {
            if (input) {
                input.addEventListener('input', () => this.calculateNutrition());
            }
        });

        if (this.btnCalcAddMeal) {
            this.btnCalcAddMeal.addEventListener('click', () => {
                const results = this.calculateNutrition();
                if (results.cals > 0 || results.prot > 0 || results.carb > 0 || results.fat > 0) {
                    // Populate the Add Meal modal with calculated values
                    document.getElementById('input-meal-name').value = `חישוב לפי ${results.amount} גרם/מ"ל`;
                    document.getElementById('input-meal-cals').value = results.cals;
                    document.getElementById('input-meal-prot').value = results.prot;
                    document.getElementById('input-meal-carb').value = results.carb;
                    document.getElementById('input-meal-fat').value = results.fat;

                    this.switchTab('nutrition');
                    this.openModal(this.modalAddMeal);
                } else {
                    alert('אנא הזן ערכים תקינים לפני ההוספה.');
                }
            });
        }
    },

    switchTab: function (tabId) {
        // Update nav UI
        this.navItems.forEach(i => i.classList.remove('active'));
        document.querySelector(`[data-target="${tabId}"]`).classList.add('active');

        // Update views
        this.views.forEach(v => v.classList.remove('active'));
        document.getElementById(`view-${tabId}`).classList.add('active');

        // Special init for views
        if (tabId === 'tracker') {
            currentTrackerDay = new Date().getDay();
            this.renderTracker();
        } else if (tabId === 'nutrition') {
            currentNutritionDate = new Date();
            this.renderNutrition();
        } else if (tabId === 'nutrition-calc') {
            // Optional: reset calculator when entering? Let's keep data user typed instead
            this.calculateNutrition();
        }
    },

    openModal: function (modal) {
        modal.classList.add('active');
    },

    closeModal: function (modal) {
        modal.classList.remove('active');
    },

    calculateNutrition: function () {
        const c100 = parseFloat(document.getElementById('calc-cals-100').value) || 0;
        const p100 = parseFloat(document.getElementById('calc-prot-100').value) || 0;
        const cb100 = parseFloat(document.getElementById('calc-carb-100').value) || 0;
        const f100 = parseFloat(document.getElementById('calc-fat-100').value) || 0;
        const amount = parseFloat(document.getElementById('calc-amount').value) || 0;

        const multiplier = amount / 100;

        const resCals = Math.round(c100 * multiplier);
        const resProt = (p100 * multiplier).toFixed(1);
        const resCarb = (cb100 * multiplier).toFixed(1);
        const resFat = (f100 * multiplier).toFixed(1);

        document.getElementById('calc-res-cals').textContent = resCals;
        document.getElementById('calc-res-prot').textContent = resProt;
        document.getElementById('calc-res-carb').textContent = resCarb;
        document.getElementById('calc-res-fat').textContent = resFat;

        return {
            amount: amount,
            cals: resCals,
            prot: parseFloat(resProt),
            carb: parseFloat(resCarb),
            fat: parseFloat(resFat)
        };
    },

    // --- RENDER LOGIC --- //

    renderAll: function () {
        this.renderPlannerDays();
        this.renderPlannerSelectedDay();
        if (document.getElementById('view-tracker').classList.contains('active')) {
            this.renderTracker();
        }
        if (document.getElementById('view-nutrition').classList.contains('active')) {
            this.renderNutrition();
        }
        this.renderAnalytics();
    },

    renderPlannerDays: function () {
        this.plannerSlider.innerHTML = '';

        // Get today's date to calculate the week dates
        const today = new Date();
        const currentDayOfWeek = today.getDay(); // 0 is Sunday

        // Render 7 days starting from Sunday of this week
        for (let i = 0; i < 7; i++) {
            const tempDate = new Date(today);
            tempDate.setDate(today.getDate() - currentDayOfWeek + i);

            const pill = document.createElement('div');
            pill.className = `day-pill ${i === currentPlannerDay ? 'active' : ''}`;

            // Check if day has exercises
            if (state.plan[i] && !state.plan[i].isRest && state.plan[i].exercises.length > 0) {
                pill.classList.add('has-workout');
            }

            pill.innerHTML = `
                <span class="day-name">${daysMap[i]}</span>
                <span class="day-date">${tempDate.getDate()}/${tempDate.getMonth() + 1}</span>
            `;

            pill.addEventListener('click', () => {
                currentPlannerDay = i;
                this.renderPlannerDays();
                this.renderPlannerSelectedDay();
            });

            this.plannerSlider.appendChild(pill);
        }
    },

    renderPlannerSelectedDay: function () {
        this.plannerDayTitle.textContent = `יום ${daysMap[currentPlannerDay]}`;

        const dayPlan = state.plan[currentPlannerDay];
        this.restCheckbox.checked = dayPlan.isRest;

        if (dayPlan.isRest) {
            this.exerciseListContainer.classList.add('hidden');
            this.restMessage.classList.remove('hidden');
        } else {
            this.exerciseListContainer.classList.remove('hidden');
            this.restMessage.classList.add('hidden');

            this.plannerExerciseList.innerHTML = '';
            dayPlan.exercises.forEach((ex, idx) => {
                const el = document.createElement('div');
                el.className = 'exercise-item';
                el.innerHTML = `
                    <div class="exercise-info">
                        <h4>${ex.name}</h4>
                        <p>${ex.sets} סטים | ${ex.reps} חזרות</p>
                    </div>
                    <div class="exercise-actions">
                        <button class="btn-icon btn-delete" onclick="app.deleteExercise(${currentPlannerDay}, ${idx})">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </div>
                `;
                this.plannerExerciseList.appendChild(el);
            });
        }
    },

    deleteExercise: function (dayIdx, exIdx) {
        state.plan[dayIdx].exercises.splice(exIdx, 1);
        saveState();
    },

    // --- TRACKER LOGIC --- //

    // Finds the last recorded weight for a specific exercise name
    getLastWeightForExercise: function (exerciseName) {
        let lastWeight = null;
        let lastDate = null;

        // Search backwards in history
        for (let i = state.history.length - 1; i >= 0; i--) {
            const record = state.history[i];
            if (record.type === 'workout') {
                const exData = record.data.find(e => e.name === exerciseName);
                if (exData && exData.maxWeight > 0) {
                    lastWeight = exData.maxWeight;
                    lastDate = record.date;
                    break;
                }
            }
        }
        return { weight: lastWeight, date: lastDate };
    },

    renderTracker: function () {
        this.renderTrackerDays();

        const todayPlan = state.plan[currentTrackerDay];

        this.trackerDayTitle.textContent = `אימון יום ${daysMap[currentTrackerDay]}`;

        if (todayPlan.isRest || todayPlan.exercises.length === 0) {
            document.querySelector('.today-summary').classList.add('hidden');
            this.trackerExerciseList.classList.add('hidden');
            this.btnFinishWorkout.classList.add('hidden');
            this.trackerEmptyState.classList.remove('hidden');
            return;
        }

        document.querySelector('.today-summary').classList.remove('hidden');
        this.trackerExerciseList.classList.remove('hidden');
        this.btnFinishWorkout.classList.remove('hidden');
        this.trackerEmptyState.classList.add('hidden');

        // Check if there's already a workout tracked for today
        const todayStr = formatDate(new Date());
        const hasWorkedOutToday = state.history.some(h => h.date === todayStr && h.type === 'workout');

        if (hasWorkedOutToday && currentTrackerDay === new Date().getDay()) {
            this.trackerExerciseList.innerHTML = `
                <div class="glass-card text-center" style="padding: 3rem 1rem; border: 1px solid var(--primary);">
                    <i class="fa-solid fa-circle-check text-primary" style="font-size: 4rem; margin-bottom: 1rem; filter: drop-shadow(0 0 15px var(--primary));"></i>
                    <h2>האימון הושלם להיום!</h2>
                    <p class="text-muted mt-2">כל הכבוד, המשך כך מחר.</p>
                </div>
            `;
            this.btnFinishWorkout.classList.add('hidden');
            this.trackerExerciseCount.textContent = 'אימון בוצע';
            this.progressBar.style.width = '100%';
            return;
        }

        this.trackerExerciseCount.textContent = `${todayPlan.exercises.length} תרגילים מתוכננים`;
        this.trackerExerciseList.innerHTML = '';

        trackerActiveExercises = [];

        todayPlan.exercises.forEach((ex, exIdx) => {
            const lastData = this.getLastWeightForExercise(ex.name);
            const badgeHtml = lastData.weight ?
                `<div class="last-weight-badge"><i class="fa-solid fa-clock-rotate-left"></i> אחרון: ${lastData.weight} ק"ג</div>` : '';

            const el = document.createElement('div');
            el.className = 'track-item glass-card';
            if (exIdx === 0) el.classList.add('open'); // Open first item by default
            el.dataset.exname = ex.name;

            let setsHtml = '';
            for (let s = 1; s <= ex.sets; s++) {
                setsHtml += `
                    <div class="set-row">
                        <span class="set-number">סט ${s}</span>
                        <input type="number" class="track-input weight-input" placeholder='ק"ג' ${lastData.weight ? `value="${lastData.weight}"` : ''}>
                        <input type="number" class="track-input reps-input" placeholder="חזרות">
                        <button class="btn-check-set"><i class="fa-solid fa-check"></i></button>
                    </div>
                `;
            }

            el.innerHTML = `
                <div class="track-item-header">
                    <div class="track-item-header-content">
                        <h4 style="margin-bottom:0.3rem">${ex.name}</h4>
                        <div class="d-flex justify-between align-center pr-2">
                            <span class="text-sm text-muted">יעד חזרות: ${ex.reps}</span>
                            ${badgeHtml}
                        </div>
                    </div>
                    <i class="fa-solid fa-chevron-down track-item-chevron"></i>
                </div>
                <div class="sets-container">
                    ${setsHtml}
                </div>
            `;

            this.trackerExerciseList.appendChild(el);
            trackerActiveExercises.push(ex);
        });

        this.updateProgressBar();
    },

    renderTrackerDays: function () {
        if (!this.trackerDaysSlider) return;
        this.trackerDaysSlider.innerHTML = '';

        const today = new Date();
        const currentDayOfWeek = today.getDay();

        for (let i = 0; i < 7; i++) {
            const tempDate = new Date(today);
            tempDate.setDate(today.getDate() - currentDayOfWeek + i);

            const pill = document.createElement('div');
            pill.className = `day-pill ${i === currentTrackerDay ? 'active' : ''}`;

            if (state.plan[i] && !state.plan[i].isRest && state.plan[i].exercises.length > 0) {
                pill.classList.add('has-workout');
            }

            pill.innerHTML = `
                <span class="day-name">${daysMap[i]}</span>
                <span class="day-date">${tempDate.getDate()}/${tempDate.getMonth() + 1}</span>
            `;

            pill.addEventListener('click', () => {
                currentTrackerDay = i;
                this.renderTracker();
            });

            this.trackerDaysSlider.appendChild(pill);
        }
    },

    updateProgressBar: function () {
        const totalSets = document.querySelectorAll('.btn-check-set').length;
        const completedSets = document.querySelectorAll('.btn-check-set.completed').length;

        let percentage = 0;
        if (totalSets > 0) {
            percentage = (completedSets / totalSets) * 100;
        }

        this.progressBar.style.width = `${percentage}%`;
    },

    finishWorkout: function () {
        const workoutData = [];
        const trackItems = document.querySelectorAll('.track-item');

        trackItems.forEach(item => {
            const exName = item.dataset.exname;
            const setRows = item.querySelectorAll('.set-row');
            let maxWeight = 0;
            const sets = [];

            setRows.forEach(row => {
                const weightVal = parseFloat(row.querySelector('.weight-input').value) || 0;
                const repsVal = parseInt(row.querySelector('.reps-input').value) || 0;
                const completed = row.querySelector('.btn-check-set').classList.contains('completed');

                if (weightVal > maxWeight && completed) {
                    maxWeight = weightVal;
                }

                sets.push({ weight: weightVal, reps: repsVal, completed });
            });

            workoutData.push({
                name: exName,
                maxWeight: maxWeight,
                sets: sets
            });
        });

        const todayStr = formatDate(new Date());

        state.history.push({
            date: todayStr,
            type: 'workout',
            data: workoutData
        });

        // Streak Logic Updates
        state.totalWorkouts = (state.totalWorkouts || 0) + 1;

        let shouldIncrementStreak = false;
        if (state.lastWorkoutDate) {
            const lastDate = new Date(state.lastWorkoutDate);
            const todayDate = new Date();
            // Reset hours to compare pure dates
            lastDate.setHours(0, 0, 0, 0);
            todayDate.setHours(0, 0, 0, 0);

            const diffTime = Math.abs(todayDate - lastDate);
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

            if (diffDays === 1) {
                // Worked out yesterday
                state.streak += 1;
            } else if (diffDays > 1) {
                // Missed a day
                state.streak = 1;
            }
            // if diffDays === 0, they worked out twice today, streak stays same
        } else {
            // First workout ever
            state.streak = 1;
        }

        state.lastWorkoutDate = todayStr;

        saveState();

        alert('האימון נשמר בהצלחה! כל הכבוד 💪');

        // Force UI to show the 'Workout Completed' state
        this.renderTracker();
    },

    // --- ANALYTICS LOGIC --- //

    renderAnalytics: function () {
        // 0. Highlights
        const streakEl = document.getElementById('stat-streak');
        const workoutsEl = document.getElementById('stat-total-workouts');
        const weightChangeEl = document.getElementById('stat-weight-change');

        if (streakEl) streakEl.textContent = state.streak || 0;
        if (workoutsEl) workoutsEl.textContent = state.totalWorkouts || 0;

        // Calculate 7-day weight change
        if (weightChangeEl) {
            if (state.userConfig.weights && state.userConfig.weights.length >= 2) {
                // Sort weights by date (newest first)
                const sortedWeightsForCalc = [...state.userConfig.weights].sort((a, b) => new Date(b.date) - new Date(a.date));
                const currentWeight = sortedWeightsForCalc[0].weight;
                const currentDate = new Date(sortedWeightsForCalc[0].date);

                // Find a weight from about 7 days ago (or earlier)
                let pastWeight = null;
                for (let i = 1; i < sortedWeightsForCalc.length; i++) {
                    const recordDate = new Date(sortedWeightsForCalc[i].date);
                    const diffDays = Math.floor((currentDate - recordDate) / (1000 * 60 * 60 * 24));
                    if (diffDays >= 7) {
                        pastWeight = sortedWeightsForCalc[i].weight;
                        break;
                    }
                }

                // If we didn't find one 7+ days ago, just take the oldest one available
                if (!pastWeight && sortedWeightsForCalc.length > 1) {
                    pastWeight = sortedWeightsForCalc[sortedWeightsForCalc.length - 1].weight;
                }

                if (pastWeight) {
                    const diff = currentWeight - pastWeight;
                    const pctChange = ((diff / pastWeight) * 100).toFixed(1);

                    if (diff > 0) {
                        weightChangeEl.innerHTML = `<span class="text-danger" style="font-size:1.4rem;">+${pctChange}% <i class="fa-solid fa-arrow-trend-up"></i></span>`;
                    } else if (diff < 0) {
                        weightChangeEl.innerHTML = `<span class="text-primary" style="font-size:1.4rem;">${pctChange}% <i class="fa-solid fa-arrow-trend-down"></i></span>`;
                    } else {
                        weightChangeEl.innerHTML = `<span class="text-muted" style="font-size:1.4rem;">0% -</span>`;
                    }
                } else {
                    weightChangeEl.innerHTML = `<span class="text-muted" style="font-size:1.4rem;">אין מספיק נתונים</span>`;
                }
            } else {
                weightChangeEl.innerHTML = `<span class="text-muted" style="font-size:1.4rem;">אין מספיק נתונים</span>`;
            }
        }

        // 1. BMI
        if (state.userConfig.height) this.bmiHeight.value = state.userConfig.height;
        if (state.userConfig.age) this.bmiAge.value = state.userConfig.age;

        const lastWeightObj = state.userConfig.weights.length > 0 ?
            state.userConfig.weights[state.userConfig.weights.length - 1] : null;

        if (state.userConfig.height && lastWeightObj) {
            const h = parseFloat(state.userConfig.height) / 100; // to meters
            const w = lastWeightObj.weight;
            const bmi = (w / (h * h)).toFixed(1);

            this.bmiValue.textContent = bmi;

            let statusText = '';
            let color = '';
            if (bmi < 18.5) { statusText = 'תת משקל'; color = '#00e1ff'; }
            else if (bmi >= 18.5 && bmi <= 24.9) { statusText = 'משקל תקין'; color = '#00ff88'; }
            else if (bmi >= 25 && bmi <= 29.9) { statusText = 'עודף משקל'; color = '#ffd32a'; }
            else { statusText = 'השמנת יתר'; color = '#ff4757'; }

            this.bmiStatus.textContent = statusText;
            this.bmiStatus.style.color = color;
            document.querySelector('.bmi-circle').style.borderColor = color;
            document.querySelector('.bmi-circle').style.boxShadow = `0 0 20px ${color}40`;
        } else {
            this.bmiValue.textContent = '--.-';
            this.bmiStatus.textContent = 'הזן נתוני גובה ושקילה';
            this.bmiStatus.style.color = 'inherit';
        }

        // 2. Weight History
        this.weightHistoryList.innerHTML = '';
        if (state.userConfig.weights.length === 0) {
            this.weightHistoryList.innerHTML = '<p class="text-sm text-center">טרם הוזנו שקילות.</p>';
        } else {
            // Sort by date desc
            const sortedWeights = [...state.userConfig.weights].sort((a, b) => new Date(b.date) - new Date(a.date));

            sortedWeights.forEach((w, idx) => {
                let diffHtml = '';
                if (idx < sortedWeights.length - 1) {
                    const prevW = sortedWeights[idx + 1].weight;
                    const diff = (w.weight - prevW).toFixed(1);
                    if (diff > 0) {
                        diffHtml = `<span style="color:var(--danger); font-size:0.8rem;"><i class="fa-solid fa-arrow-trend-up"></i> +${diff}kg</span>`;
                    } else if (diff < 0) {
                        diffHtml = `<span style="color:var(--primary); font-size:0.8rem;"><i class="fa-solid fa-arrow-trend-down"></i> ${diff}kg</span>`;
                    } else {
                        diffHtml = `<span style="color:var(--text-muted); font-size:0.8rem;">ללא שינוי</span>`;
                    }
                }

                const el = document.createElement('div');
                el.className = 'stats-row';
                el.innerHTML = `
                    <div class="stat-date">${w.date.split('-').reverse().join('/')}</div>
                    <div class="stat-diff">${diffHtml}</div>
                    <div class="stat-val-group">
                        <div class="stat-value">${w.weight} kg</div>
                        <button class="btn-delete-small" onclick="app.deleteWeight(${idx}, event)" title="מחק שקילה"><i class="fa-solid fa-trash"></i></button>
                    </div>
                `;
                this.weightHistoryList.appendChild(el);
            });
        }

        // 3. Exercise Progress (Extract max weights from history)
        this.exerciseProgressList.innerHTML = '';

        // Find exercises we have history for
        const progressMap = {};
        state.history.forEach(session => {
            if (session.type === 'workout') {
                session.data.forEach(ex => {
                    if (ex.maxWeight > 0) {
                        if (!progressMap[ex.name]) progressMap[ex.name] = [];
                        progressMap[ex.name].push({ date: session.date, weight: ex.maxWeight });
                    }
                });
            }
        });

        if (Object.keys(progressMap).length === 0) {
            this.exerciseProgressList.innerHTML = '<p class="text-sm text-center">השלם אימונים כדי לראות התקדמות משקלים.</p>';
        } else {
            for (const [exName, records] of Object.entries(progressMap)) {
                if (records.length > 0) {
                    const latest = records[records.length - 1].weight;
                    const first = records[0].weight;
                    const diff = latest - first;

                    let trendIcon = diff >= 0 ?
                        '<i class="fa-solid fa-arrow-trend-up text-primary"></i>' :
                        '<i class="fa-solid fa-arrow-trend-down text-danger"></i>';

                    if (records.length === 1) trendIcon = '-';

                    const el = document.createElement('div');
                    el.className = 'stats-row';
                    el.innerHTML = `
                        <div style="font-size:0.9rem;">${exName}</div>
                        <div class="text-sm text-muted">${trendIcon} ${records.length > 1 ? (diff > 0 ? '+' : '') + diff + 'kg' : ''}</div>
                        <div class="stat-value">${latest} <span style="font-size:0.7rem; color:var(--text-muted)">kg</span></div>
                    `;
                    this.exerciseProgressList.appendChild(el);
                }
            }
        }
    },

    deleteWeight: function (idx, event) {
        event.stopPropagation();
        if (confirm('האם אתה בטוח שברצונך למחוק שקילה זו?')) {
            // Because we sorted the array for display, the idx is from the reversed array
            // We need to map it back to the original index
            const sortedWeights = [...state.userConfig.weights].sort((a, b) => new Date(b.date) - new Date(a.date));
            const targetWeight = sortedWeights[idx];

            const originalIdx = state.userConfig.weights.findIndex(w => w.date === targetWeight.date && w.weight === targetWeight.weight);
            if (originalIdx > -1) {
                state.userConfig.weights.splice(originalIdx, 1);
                saveState();
            }
        }
    },

    // --- NUTRITION LOGIC --- //

    renderNutritionDays: function () {
        if (!this.nutritionDaysSlider) return;
        this.nutritionDaysSlider.innerHTML = '';

        const today = new Date();

        // Render from 3 days ago to 3 days ahead
        for (let i = -3; i <= 3; i++) {
            const tempDate = new Date(today);
            tempDate.setDate(today.getDate() + i);

            const isSelectedDay = tempDate.toDateString() === currentNutritionDate.toDateString();
            const dateKey = formatDate(tempDate);

            const pill = document.createElement('div');
            pill.className = `day-pill ${isSelectedDay ? 'active' : ''}`;

            if (state.nutritionLog[dateKey] && state.nutritionLog[dateKey].meals && state.nutritionLog[dateKey].meals.length > 0) {
                pill.classList.add('has-workout'); // reusing dot indicator
            }

            pill.innerHTML = `
                <span class="day-name">${i === 0 ? 'היום' : daysMap[tempDate.getDay()]}</span>
                <span class="day-date">${tempDate.getDate()}/${tempDate.getMonth() + 1}</span>
            `;

            pill.addEventListener('click', () => {
                currentNutritionDate = tempDate;
                this.renderNutrition();
            });

            this.nutritionDaysSlider.appendChild(pill);
        }
    },

    renderNutrition: function () {
        this.renderNutritionDays();

        const dateKey = formatDate(currentNutritionDate);
        const dayLog = state.nutritionLog[dateKey] || { meals: [], water: 0 };
        const meals = dayLog.meals;
        const water = dayLog.water || 0;
        const goals = state.userConfig.nutritionGoals;

        // Title formatting
        const todayStr = formatDate(new Date());

        let dayName = daysMap[currentNutritionDate.getDay()];
        // Shorten the day name to one letter (א', ב' etc)
        let shortDayName = dayName;
        if (dayName === 'ראשון') shortDayName = "א'";
        if (dayName === 'שני') shortDayName = "ב'";
        if (dayName === 'שלישי') shortDayName = "ג'";
        if (dayName === 'רביעי') shortDayName = "ד'";
        if (dayName === 'חמישי') shortDayName = "ה'";
        if (dayName === 'שישי') shortDayName = "ו'";
        if (dayName === 'שבת') shortDayName = "שבת";

        let dateFormatted = `${currentNutritionDate.getDate() < 10 ? '0' + currentNutritionDate.getDate() : currentNutritionDate.getDate()}/${(currentNutritionDate.getMonth() + 1) < 10 ? '0' + (currentNutritionDate.getMonth() + 1) : (currentNutritionDate.getMonth() + 1)}`;

        if (dateKey === todayStr) {
            this.nutritionDayTitle.textContent = `היום (${shortDayName} ${dateFormatted})`;
        } else {
            this.nutritionDayTitle.textContent = `${shortDayName} ${dateFormatted}`;
        }

        // Compute Totals
        let totals = { calories: 0, protein: 0, carbs: 0, fat: 0 };
        meals.forEach(m => {
            totals.calories += m.cals || 0;
            totals.protein += m.prot || 0;
            totals.carbs += m.carb || 0;
            totals.fat += m.fat || 0;
        });

        // Helper to update progress bars
        const updateMacroUI = (macro, current, goal, unit = '') => {
            const currentEl = document.getElementById(`${macro}-current`);
            const goalEl = document.getElementById(`${macro}-goal`);
            if (currentEl) currentEl.textContent = current;
            if (goalEl) goalEl.textContent = goal;

            let pct = goal > 0 ? (current / goal) * 100 : 0;
            if (pct > 100) pct = 100;
            const barEl = document.getElementById(`${macro}-bar`);
            if (barEl) barEl.style.width = `${pct}%`;

            let remaining = goal - current;
            const remainingEl = document.getElementById(`${macro}-remaining`);
            if (remainingEl) {
                if (remaining > 0) {
                    // specific text for water
                    if (macro === 'water') {
                        remainingEl.innerHTML = `${remaining.toFixed(1)}${unit} נותר <i class="fa-solid fa-droplet" style="color:#00e1ff"></i>`;
                    } else {
                        remainingEl.textContent = `${remaining.toFixed(1)}${unit} נותר`;
                    }
                    remainingEl.style.color = 'var(--text-muted)';
                } else {
                    remainingEl.textContent = `היעד הושלם!`;
                    remainingEl.style.color = 'var(--primary)';
                }
            }
        };

        updateMacroUI('cals', totals.calories, goals.calories, '');
        updateMacroUI('prot', totals.protein, goals.protein, '');
        updateMacroUI('carb', totals.carbs, goals.carbs, '');
        updateMacroUI('fat', totals.fat, goals.fat, '');

        // Manual update for Water (since it might not exist yet in older DOM structure)
        const waterCurrentEl = document.getElementById('water-current');
        if (waterCurrentEl) {
            updateMacroUI('water', water, goals.water || 2.5, 'L');
        }

        // Render Meals List
        this.dailyMealsList.innerHTML = '';
        if (meals.length === 0) {
            this.dailyMealsList.innerHTML = '<p class="text-sm text-center text-muted">לא הוזנו ארוחות ביום זה.</p>';
        } else {
            meals.forEach((meal, idx) => {
                const el = document.createElement('div');
                el.className = 'meal-item';
                el.innerHTML = `
                    <div class="meal-item-header">
                        <span class="meal-title">${meal.name}</span>
                        <div class="d-flex" style="gap:5px;">
                            <button class="btn-icon btn-delete-small" style="width:24px; height:24px; color:var(--text-main);" onclick="app.openEditMeal('${dateKey}', ${idx})" title="ערוך ארוחה"><i class="fa-solid fa-pen"></i></button>
                            <button class="btn-icon btn-delete-small" style="width:24px; height:24px;" onclick="app.deleteMeal('${dateKey}', ${idx})" title="מחק ארוחה"><i class="fa-solid fa-trash"></i></button>
                        </div>
                    </div>
                    <div class="meal-macros">
                        <span><span class="meal-cals-val">${meal.cals}</span> קלוריות</span>
                        <span><span class="meal-macro-val">${meal.prot}</span> חלבון</span>
                        <span><span class="meal-macro-val">${meal.carb}</span> פחמימה</span>
                        <span><span class="meal-macro-val">${meal.fat}</span> שומן</span>
                    </div>
                `;
                this.dailyMealsList.appendChild(el);
            });
        }
    },

    openEditMeal: function (dateKey, idx) {
        const meal = state.nutritionLog[dateKey].meals[idx];
        if (!meal) return;

        document.getElementById('edit-meal-idx').value = idx;
        document.getElementById('edit-meal-name').value = meal.name;
        document.getElementById('edit-meal-cals').value = meal.cals || 0;
        document.getElementById('edit-meal-prot').value = meal.prot || 0;
        document.getElementById('edit-meal-carb').value = meal.carb || 0;
        document.getElementById('edit-meal-fat').value = meal.fat || 0;

        this.openModal(this.modalEditMeal);
    },

    deleteMeal: function (dateKey, idx) {
        if (confirm('האם אתה בטוח שברצונך למחוק ארוחה זו?')) {
            state.nutritionLog[dateKey].meals.splice(idx, 1);
            saveState();
        }
    },

    renderFavoriteMealsModal: function (searchQuery = '') {
        this.favoriteMealsList.innerHTML = '';
        if (!state.favoriteMeals || state.favoriteMeals.length === 0) {
            this.favoriteMealsList.innerHTML = '<p class="text-sm text-center text-muted p-3">טרם שמרת ארוחות למאגר.</p>';
            return;
        }

        const filteredMeals = state.favoriteMeals.filter(meal =>
            meal.name.toLowerCase().includes(searchQuery)
        );

        if (filteredMeals.length === 0) {
            this.favoriteMealsList.innerHTML = '<p class="text-sm text-center text-muted p-3">לא נמצאו ארוחות שתואמות לחיפוש.</p>';
            return;
        }

        filteredMeals.forEach(meal => {
            // Need to find original index for deletion/adding since we filtered the array
            const originalIdx = state.favoriteMeals.findIndex(m => m.id === meal.id);

            const el = document.createElement('div');
            el.className = 'fav-meal-card';
            el.innerHTML = `
                <div>
                    <div class="meal-title mb-1">${meal.name}</div>
                    <div class="text-sm text-muted">
                        ${meal.cals} קל' | ${meal.prot} ח' | ${meal.carb} פ' | ${meal.fat} ש'
                    </div>
                </div>
                <div class="d-flex align-center gap-2" style="gap:10px;">
                    <button class="btn-add-fav" onclick="app.addFavoriteMealToDay(${originalIdx})">הוסף להיום</button>
                    <button class="btn-delete-small" onclick="app.deleteFavoriteMeal(${originalIdx})"><i class="fa-solid fa-trash"></i></button>
                </div>
            `;
            this.favoriteMealsList.appendChild(el);
        });
    },

    addFavoriteMealToDay: function (favIdx) {
        const meal = state.favoriteMeals[favIdx];
        const dateKey = formatDate(currentNutritionDate);

        if (!state.nutritionLog[dateKey]) { state.nutritionLog[dateKey] = { meals: [], water: 0 }; }

        state.nutritionLog[dateKey].meals.push({
            id: generateId(),
            name: meal.name,
            cals: meal.cals,
            prot: meal.prot,
            carb: meal.carb,
            fat: meal.fat
        });

        this.closeModal(this.modalFavoriteMeals);
        saveState();
    },

    deleteFavoriteMeal: function (favIdx) {
        if (confirm('מחק ארוחה מועדפת זו?')) {
            state.favoriteMeals.splice(favIdx, 1);
            saveState();
        }
    }
};

// Start app
document.addEventListener('DOMContentLoaded', () => {
    app.init();
});

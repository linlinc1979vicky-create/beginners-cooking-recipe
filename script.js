// =========================================================================
// Firebase SDK Modular Imports
// =========================================================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { 
    getFirestore, 
    collection, 
    addDoc, 
    getDocs, 
    doc, 
    updateDoc, 
    getDoc,
    query, 
    orderBy,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// =========================================================================
// REPLACE WITH YOUR FIREBASE PROJECT CONFIG FROM FIREBASE CONSOLE
const firebaseConfig = {
  apiKey: "AIzaSyAO8n-wMTa6MN5WJxggd_gsBDhYRxeSGF4",
  authDomain: "beginner-cook-recipe.firebaseapp.com",
  projectId: "beginner-cook-recipe",
  storageBucket: "beginner-cook-recipe.firebasestorage.app",
  messagingSenderId: "563081494051",
  appId : "1:563081494051:web:1109178db70360b39b3b96" , 
  measurementId: "G-SNLMREQHFW"
};
// Initialize Firebase & Firestore database
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Setup constants & collection references
const RECIPES_COLLECTION = "recipes";
const recipesRef = collection(db, RECIPES_COLLECTION);

// =========================================================================
// Fallback Data (Automatic Seed If Firestore is Empty)
// =========================================================================
const DEFAULT_PLACEHOLDERS = {
    meals: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&q=80&w=800",
    snack: "https://images.unsplash.com/photo-1541532713592-79a0317b6b77?auto=format&fit=crop&q=80&w=800",
    desserts: "https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&q=80&w=800",
    drinks: "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&q=80&w=800"
};

const DEFAULT_RECIPES = [
    {
        title: "Golden Creamy Carbonara",
        category: "meals",
        cookTime: 20,
        image: "https://images.unsplash.com/photo-1612874742237-6526221588e3?auto=format&fit=crop&q=80&w=800",
        ingredients: ["200g Spaghetti", "100g Guanciale or Pancetta", "2 Large Fresh Egg yolks", "50g Grated Pecorino cheese", "Ground black pepper"],
        instructions: ["Cook spaghetti in heavily salted water.", "Crisp the meat in a pan until golden, then turn off the heat.", "Whisk egg yolks and cheese with some pasta water.", "Combine pasta, egg cream, and crispy meat in the warm pan off-burner."],
        avgRating: 4.8,
        reviews: [
            { author: "Emma S.", rating: 5, comment: "I succeeded on my first attempt! No scrambled eggs." }
        ]
    },
    {
        title: "Berry Chocolate Mug Cake",
        category: "desserts",
        cookTime: 5,
        image: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&q=80&w=800",
        ingredients: ["4 tbsp All-purpose flour", "2 tbsp Sugar", "1 tbsp Cocoa powder", "3 tbsp Milk", "1 tbsp Melted butter", "A handful of fresh berries"],
        instructions: ["Mix all dry ingredients in your favorite large microwave-safe mug.", "Add milk and melted butter, stir until smooth.", "Drop berries in the center.", "Microwave on High for 70-80 seconds. Let cool slightly."],
        avgRating: 4.5,
        reviews: [
            { author: "Alex K.", rating: 4, comment: "Super fast sweet treat! Highly recommend." }
        ]
    }
];

// Local state for filter and query operations
let loadedRecipes = [];
let activeRecipeId = null;
let activeCategory = "all";

// =========================================================================
// DOM elements selectors
// =========================================================================
const navLinks = document.querySelectorAll(".nav-link");
const navLogo = document.getElementById("nav-logo");
const pageSections = document.querySelectorAll(".page-section");
const menuToggle = document.getElementById("menu-toggle");
const navbar = document.getElementById("navbar");
const categoryButtons = document.querySelectorAll(".cat-btn");
const searchInput = document.getElementById("search-input");
const ratingSelect = document.getElementById("rating-select");
const recipeGrid = document.getElementById("recipe-grid");

// Add Form elements
const addRecipeForm = document.getElementById("add-recipe-form");

// Detail Page elements
const backToHomeBtn = document.getElementById("back-to-home");
const recipeDetailContent = document.getElementById("recipe-detail-content");
const feedbackForm = document.getElementById("feedback-form");
const starPicker = document.getElementById("star-picker");
const selectedRatingInput = document.getElementById("selected-rating");
const commentInput = document.getElementById("comment-input");
const commentsList = document.getElementById("comments-list");

// =========================================================================
// SPA Navigation Handling
// =========================================================================
function switchPage(targetPageId) {
    pageSections.forEach(section => {
        if (section.id === targetPageId) {
            section.classList.add("active");
        } else {
            section.classList.remove("active");
        }
    });

    // Sync navbar link state
    navLinks.forEach(link => {
        if (link.getAttribute("data-target") === targetPageId) {
            link.classList.add("active");
        } else {
            link.classList.remove("active");
        }
    });

    // Close Mobile Navigation
    navbar.classList.remove("mobile-active");
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Nav links Event Listeners
navLinks.forEach(link => {
    link.addEventListener("click", (e) => {
        e.preventDefault();
        const target = link.getAttribute("data-target");
        switchPage(target);
    });
});

navLogo.addEventListener("click", (e) => {
    e.preventDefault();
    switchPage("home-page");
});

// Mobile menu toggler
menuToggle.addEventListener("click", () => {
    navbar.classList.toggle("mobile-active");
});

// Category quick filter buttons
categoryButtons.forEach(btn => {
    btn.addEventListener("click", () => {
        categoryButtons.forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        activeCategory = btn.getAttribute("data-category");
        renderRecipes();
        switchPage("home-page");
    });
});

// =========================================================================
// Real-Time Database Connection (onSnapshot)
// =========================================================================
function listenToRecipes() {
    // Keeps database and local memory permanently synced in real time
    onSnapshot(recipesRef, (snapshot) => {
        if (snapshot.empty) {
            // Seed base database dynamically if completely blank
            seedDefaultData();
            return;
        }

        loadedRecipes = [];
        snapshot.forEach((docSnap) => {
            loadedRecipes.push({
                id: docSnap.id,
                ...docSnap.data()
            });
        });

        renderRecipes();
        
        // Dynamic detail page sync update if viewing a dynamic item
        if (activeRecipeId) {
            renderRecipeDetails(activeRecipeId);
        }
    }, (error) => {
        console.error("Firestore database sync error: ", error);
        recipeGrid.innerHTML = `<p class="loading-spinner">Error loading database. Make sure you set your credentials.</p>`;
    });
}

async function seedDefaultData() {
    console.log("Seeding base beginner recipes to database...");
    for (const r of DEFAULT_RECIPES) {
        await addDoc(recipesRef, r);
    }
}

// =========================================================================
// Render Home Page Recipes List
// =========================================================================
function renderRecipes() {
    recipeGrid.innerHTML = "";

    const searchTerm = searchInput.value.toLowerCase().trim();
    const minRating = parseFloat(ratingSelect.value);

    const filtered = loadedRecipes.filter(recipe => {
        // Category check
        const matchesCategory = (activeCategory === "all" || recipe.category === activeCategory);
        
        // Rating filter check (always falls back to 0 if recipe hasn't been reviewed)
        const currentRating = recipe.avgRating || 0;
        const matchesRating = currentRating >= minRating;

        // Search text check (looks inside title & ingredients)
        const inTitle = recipe.title.toLowerCase().includes(searchTerm);
        const inIngredients = recipe.ingredients.some(ing => ing.toLowerCase().includes(searchTerm));
        const matchesSearch = inTitle || inIngredients;

        return matchesCategory && matchesRating && matchesSearch;
    });

    if (filtered.length === 0) {
        recipeGrid.innerHTML = `
            <div class="loading-spinner">
                <i class="fas fa-cookie-bite" style="font-size: 2.5rem; margin-bottom: 1rem; color: var(--text-light);"></i>
                <p>No recipes found matching your filters!</p>
            </div>`;
        return;
    }

    filtered.forEach(recipe => {
        const card = document.createElement("div");
        card.className = "recipe-card";

        // Fallback placeholder images if the provided image field is blank or broken
        const imgUrl = recipe.image || DEFAULT_PLACEHOLDERS[recipe.category] || DEFAULT_PLACEHOLDERS.meals;
        const ratingDisplay = recipe.avgRating ? recipe.avgRating.toFixed(1) : "New";

        card.innerHTML = `
            <div class="card-img-container">
                <img src="${imgUrl}" alt="${recipe.title}" onerror="this.onerror=null; this.src='${DEFAULT_PLACEHOLDERS.meals}';">
                <span class="tag-badge">${recipe.category}</span>
            </div>
            <div class="card-content">
                <h3>${recipe.title}</h3>
                <div class="card-meta">
                    <span><i class="far fa-clock"></i> ${recipe.cookTime} min</span>
                    <div class="stars">
                        <i class="fas fa-star"></i> 
                        <span class="avg-text">${ratingDisplay}</span>
                    </div>
                </div>
                <button class="card-btn view-details" data-id="${recipe.id}">View Recipe</button>
            </div>
        `;
        recipeGrid.appendChild(card);
    });

    // Assign view actions on dynamic element buttons
    document.querySelectorAll(".view-details").forEach(button => {
        button.addEventListener("click", () => {
            const recipeId = button.getAttribute("data-id");
            showRecipeDetailsPage(recipeId);
        });
    });
}

// Add filters dynamic responsiveness
searchInput.addEventListener("input", renderRecipes);
ratingSelect.addEventListener("change", renderRecipes);

// =========================================================================
// Render Recipe Details Page
// =========================================================================
function showRecipeDetailsPage(recipeId) {
    activeRecipeId = recipeId;
    renderRecipeDetails(recipeId);
    switchPage("recipe-detail-page");
}

function renderRecipeDetails(recipeId) {
    const recipe = loadedRecipes.find(r => r.id === recipeId);
    if (!recipe) return;

    const ratingDisplay = recipe.avgRating ? `${recipe.avgRating.toFixed(1)} / 5` : "No ratings yet";
    const imgUrl = recipe.image || DEFAULT_PLACEHOLDERS[recipe.category] || DEFAULT_PLACEHOLDERS.meals;

    recipeDetailContent.innerHTML = `
        <div class="detail-hero">
            <img src="${imgUrl}" alt="${recipe.title}" onerror="this.onerror=null; this.src='${DEFAULT_PLACEHOLDERS.meals}';">
            <div class="detail-hero-overlay">
                <h2>${recipe.title}</h2>
                <div class="detail-meta">
                    <span class="detail-tag"><i class="fas fa-utensils"></i> ${recipe.category}</span>
                    <span><i class="far fa-clock"></i> Ready in ${recipe.cookTime} minutes</span>
                    <span class="rating-avg"><i class="fas fa-star"></i> Average Rating: ${ratingDisplay}</span>
                </div>
            </div>
        </div>
        <div class="detail-body">
            <div class="ingredients-box">
                <h3>Ingredients Needed</h3>
                <ul class="ingredients-list">
                    ${recipe.ingredients.map(ing => `<li>${ing}</li>`).join('')}
                </ul>
            </div>
            <div class="instructions-box">
                <h3>Easy Cooking Steps</h3>
                <ol class="instructions-list">
                    ${recipe.instructions.map(step => `<li>${step}</li>`).join('')}
                </ol>
            </div>
        </div>
    `;

    // Render comments feed
    commentsList.innerHTML = "";
    if (!recipe.reviews || recipe.reviews.length === 0) {
        commentsList.innerHTML = `<p style="color: var(--text-light); text-align: center; font-style: italic;">Be the first to leave a review and tip for fellow beginners!</p>`;
        return;
    }

    recipe.reviews.forEach(review => {
        const reviewEl = document.createElement("div");
        reviewEl.className = "review-item";

        // Draw stars
        let starsHtml = "";
        for (let i = 1; i <= 5; i++) {
            if (i <= review.rating) {
                starsHtml += `<i class="fas fa-star"></i>`;
            } else {
                starsHtml += `<i class="far fa-star"></i>`;
            }
        }

        reviewEl.innerHTML = `
            <div class="review-header">
                <span class="review-author">${review.author}</span>
                <span class="review-stars">${starsHtml}</span>
            </div>
            <p class="review-body">${review.comment}</p>
        `;
        commentsList.appendChild(reviewEl);
    });
}

backToHomeBtn.addEventListener("click", () => {
    activeRecipeId = null;
    resetReviewForm();
    switchPage("home-page");
});

// =========================================================================
// Dynamic Star Rating Form System
// =========================================================================
const starOptions = starPicker.querySelectorAll(".star-option");

starOptions.forEach(star => {
    star.addEventListener("click", () => {
        const value = parseInt(star.getAttribute("data-value"));
        selectedRatingInput.value = value;
        updateStarPickerUI(value);
    });

    star.addEventListener("mouseover", () => {
        const value = parseInt(star.getAttribute("data-value"));
        highlightStars(value);
    });

    star.addEventListener("mouseleave", () => {
        const currentVal = parseInt(selectedRatingInput.value);
        updateStarPickerUI(currentVal);
    });
});

function highlightStars(val) {
    starOptions.forEach(s => {
        const starVal = parseInt(s.getAttribute("data-value"));
        if (starVal <= val) {
            s.className = "fas fa-star star-option hover";
        } else {
            s.className = "far fa-star star-option";
        }
    });
}

function updateStarPickerUI(val) {
    starOptions.forEach(s => {
        const starVal = parseInt(s.getAttribute("data-value"));
        if (starVal <= val) {
            s.className = "fas fa-star star-option selected";
        } else {
            s.className = "far fa-star star-option";
        }
    });
}

function resetReviewForm() {
    selectedRatingInput.value = "0";
    commentInput.value = "";
    updateStarPickerUI(0);
}

// Write/Publish comment review to active Recipe
feedbackForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const val = parseInt(selectedRatingInput.value);
    const commentText = commentInput.value.trim();

    if (val === 0) {
        alert("Please select a star rating (1 to 5) for this recipe.");
        return;
    }

    if (!activeRecipeId) return;

    try {
        const targetDocRef = doc(db, RECIPES_COLLECTION, activeRecipeId);
        const docSnap = await getDoc(targetDocRef);

        if (docSnap.exists()) {
            const data = docSnap.data();
            const originalReviews = data.reviews || [];

            // Simple naming scheme for beginners
            const newReview = {
                author: "Anonymous Chef",
                rating: val,
                comment: commentText
            };

            const updatedReviews = [...originalReviews, newReview];

            // Math: Compute updated running average rating
            const totalRatingSum = updatedReviews.reduce((sum, r) => sum + r.rating, 0);
            const nextAverageRating = totalRatingSum / updatedReviews.length;

            // Update recipe doc on Firebase
            await updateDoc(targetDocRef, {
                reviews: updatedReviews,
                avgRating: parseFloat(nextAverageRating.toFixed(2))
            });

            resetReviewForm();
        }
    } catch (err) {
        console.error("Failed to post user review: ", err);
        alert("Oops! Review submit failed. Check console and ensure your firebaseConfig block is correctly loaded.");
    }
});

// =========================================================================
// Create / Publish Recipe Form Handling
// =========================================================================
addRecipeForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const title = document.getElementById("recipe-title").value.trim();
    const category = document.getElementById("recipe-category").value;
    const cookTime = parseInt(document.getElementById("recipe-time").value);
    const image = document.getElementById("recipe-image").value.trim();
    
    // Convert textarea string chunks to arrays
    const ingredients = document.getElementById("recipe-ingredients").value
        .split('\n')
        .map(line => line.trim())
        .filter(line => line.length > 0);
        
    const instructions = document.getElementById("recipe-instructions").value
        .split('\n')
        .map(line => line.trim())
        .filter(line => line.length > 0);

    const newRecipe = {
        title,
        category,
        cookTime,
        image: image || null, // Firebase handles nulls gracefully
        ingredients,
        instructions,
        avgRating: 0,
        reviews: []
    };

    try {
        // Upload dynamic user recipe directly to live Firestore database
        await addDoc(recipesRef, newRecipe);
        addRecipeForm.reset();
        
        // Visual toast confirmation
        alert("Delicious! Your recipe is saved and live in the community feed.");
        
        // Send back to home page
        activeCategory = "all";
        categoryButtons.forEach(b => {
            if(b.getAttribute("data-category") === "all") b.classList.add("active");
            else b.classList.remove("active");
        });
        
        switchPage("home-page");
    } catch (error) {
        console.error("Failed writing document to Firestore: ", error);
        alert("Oh no! Failed to publish. Check that your Firestore credentials in script.js are correctly updated!");
    }
});

// Run live dynamic cloud data listening service
listenToRecipes();
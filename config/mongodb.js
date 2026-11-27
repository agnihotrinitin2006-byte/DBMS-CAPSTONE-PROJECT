/**
 * MongoDB Atlas Connection & Mongoose Model Layer
 * Stores semi-structured menu metadata: allergens, dietary tags, chef tasting notes,
 * student feedback reviews, and carbon sustainability ratings.
 * Features an automatic fallback store if MONGODB_URI is unconfigured.
 */

const mongoose = require('mongoose');
require('dotenv').config();

let isMongoConnected = false;

// 1. Define Mongoose Schema for Semi-Structured Menu Metadata
const MenuMetadataSchema = new mongoose.Schema({
    menu_item_id: { type: Number, required: true, unique: true, index: true },
    dish_name: { type: String, required: true },
    dietary_tags: [{ type: String }],
    allergens: [{ type: String }],
    chef_notes: { type: String },
    sustainability_rating: { type: String, enum: ['A+', 'A', 'B', 'C', 'D'], default: 'A' },
    average_rating: { type: Number, min: 1, max: 5, default: 4.5 },
    student_reviews: [
        {
            student_id: String,
            student_name: String,
            rating: { type: Number, min: 1, max: 5 },
            comment: String,
            created_at: { type: Date, default: Date.now }
        }
    ]
}, { timestamps: true });

let MenuMetadataModel = null;
try {
    MenuMetadataModel = mongoose.model('MenuMetadata', MenuMetadataSchema);
} catch (e) {
    MenuMetadataModel = mongoose.models.MenuMetadata;
}

// 2. Mock In-Memory Store for Semi-Structured Metadata (Graceful fallback)
const mockMetadataStore = {
    1: {
        menu_item_id: 1,
        dish_name: 'Chicken Tikka Masala with Basmati Rice',
        dietary_tags: ['Halal Certified', 'High Protein', 'Gluten-Free Rice', 'Chef Recommended'],
        allergens: ['Dairy (Heavy Cream)', 'Trace Nut Processing'],
        chef_notes: 'Marinated in yogurt and aromatic spices for 18 hours. Cream added at low simmer to prevent curdling.',
        sustainability_rating: 'B',
        average_rating: 4.8,
        student_reviews: [
            { student_id: 'STU-2024-001', student_name: 'Alex Johnson', rating: 5, comment: 'Phenomenal flavor and tender chicken. Easily the best dish of the week!' },
            { student_id: 'STU-2024-003', student_name: 'Rohan Gupta', rating: 5, comment: 'Authentic spices and completely halal compliant.' }
        ]
    },
    2: {
        menu_item_id: 2,
        dish_name: 'Grilled Atlantic Salmon with Herb Quinoa',
        dietary_tags: ['Omega-3 Rich', 'Gluten-Free', 'Heart Healthy', 'Low Sodium'],
        allergens: ['Fish (Atlantic Salmon)'],
        chef_notes: 'Wild-caught sustainable salmon seared skin-down for crisp texture. Seasoned with fresh rosemary & tarragon.',
        sustainability_rating: 'A',
        average_rating: 4.7,
        student_reviews: [
            { student_id: 'STU-2024-007', student_name: 'David Kim', rating: 5, comment: 'Healthy and delicious after afternoon workout.' }
        ]
    },
    3: {
        menu_item_id: 3,
        dish_name: 'Vegetarian Garden Lasagna',
        dietary_tags: ['Vegetarian', 'Locally Sourced Farm Greens', 'Comfort Classic'],
        allergens: ['Gluten (Wheat Pasta)', 'Dairy (Cheddar & Ricotta)'],
        chef_notes: 'Layered with vine-ripened Roma tomatoes and organic garden spinach. Baked until cheese crust is golden brown.',
        sustainability_rating: 'A+',
        average_rating: 4.4,
        student_reviews: [
            { student_id: 'STU-2024-002', student_name: 'Samantha Miller', rating: 4, comment: 'Very hearty and cheesy, excellent vegetarian option.' }
        ]
    },
    4: {
        menu_item_id: 4,
        dish_name: 'Crispy Tofu & Stir-Fry Vegetable Bowl',
        dietary_tags: ['100% Vegan', 'Non-GMO Soy', 'Zero Cholesterol', 'High Fiber'],
        allergens: ['Soy (Tofu)'],
        chef_notes: 'Pressed organic tofu cubes flash-fried in extra virgin olive oil with fresh crisp broccoli and bell peppers.',
        sustainability_rating: 'A+',
        average_rating: 4.2,
        student_reviews: [
            { student_id: 'STU-2024-004', student_name: 'Emily Davis', rating: 5, comment: 'As a vegan student, I am so grateful for this dish!' }
        ]
    },
    5: {
        menu_item_id: 5,
        dish_name: 'Classic Cheeseburger on Brioche',
        dietary_tags: ['High Protein', 'Student Favorite'],
        allergens: ['Gluten (Brioche Bun)', 'Dairy (Cheddar)', 'Eggs (Binding)'],
        chef_notes: '85/15 lean ground beef grilled medium-well, served with Wisconsin sharp cheddar on lightly toasted brioche.',
        sustainability_rating: 'C',
        average_rating: 4.6,
        student_reviews: [
            { student_id: 'STU-2024-005', student_name: 'Marcus Lee', rating: 5, comment: 'Juicy burger, hits the spot every Friday dinner.' }
        ]
    }
};

// 3. Connect to MongoDB Atlas
async function connectMongoDB() {
    const uri = process.env.MONGODB_URI;
    if (!uri || uri.trim() === '') {
        console.log('ℹ️  MongoDB Atlas URI not set in .env. Using built-in semi-structured document store.');
        return { connected: false, mode: 'Embedded Document Store' };
    }

    try {
        await mongoose.connect(uri, {
            serverSelectionTimeoutMS: 3000
        });
        isMongoConnected = true;
        console.log('✅ Connected to MongoDB Atlas cluster successfully.');
        return { connected: true, mode: 'Live MongoDB Atlas' };
    } catch (err) {
        isMongoConnected = false;
        console.warn('⚠️  MongoDB connection timed out or failed. Falling back to embedded document store.');
        return { connected: false, mode: 'Embedded Document Store (Fallback)', error: err.message };
    }
}

// 4. Metadata Service Methods
async function getMetadataByItemId(itemId) {
    const id = parseInt(itemId, 10);
    if (isMongoConnected && MenuMetadataModel) {
        try {
            const doc = await MenuMetadataModel.findOne({ menu_item_id: id });
            if (doc) return doc;
        } catch (e) {
            console.warn('Mongo read error, falling back:', e.message);
        }
    }
    return mockMetadataStore[id] || {
        menu_item_id: id,
        dish_name: `Dish #${id}`,
        dietary_tags: ['Standard Campus Dining'],
        allergens: ['None Specified'],
        chef_notes: 'Standard recipe preparation.',
        sustainability_rating: 'B',
        average_rating: 4.0,
        student_reviews: []
    };
}

async function addStudentReview(itemId, reviewData) {
    const id = parseInt(itemId, 10);
    if (isMongoConnected && MenuMetadataModel) {
        try {
            const updated = await MenuMetadataModel.findOneAndUpdate(
                { menu_item_id: id },
                { $push: { student_reviews: reviewData } },
                { new: true, upsert: true }
            );
            return updated;
        } catch (e) {
            console.warn('Mongo update error, falling back:', e.message);
        }
    }

    if (!mockMetadataStore[id]) {
        mockMetadataStore[id] = {
            menu_item_id: id,
            dish_name: `Dish #${id}`,
            dietary_tags: ['Chef Special'],
            allergens: [],
            chef_notes: 'Chef special recipe.',
            sustainability_rating: 'A',
            average_rating: 4.5,
            student_reviews: []
        };
    }
    mockMetadataStore[id].student_reviews.push({
        ...reviewData,
        created_at: new Date()
    });
    return mockMetadataStore[id];
}

module.exports = {
    connectMongoDB,
    MenuMetadataModel,
    getMetadataByItemId,
    addStudentReview,
    isMongoConnected: () => isMongoConnected
};

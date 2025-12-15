// Mock implementation of base44 client using localStorage

const STORAGE_KEY_PREFIX = 'cafedinamarca_';

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

class EntityClient {
    constructor(entityName) {
        this.entityName = entityName;
        this.storageKey = `${STORAGE_KEY_PREFIX}${entityName.toLowerCase()}`;
    }

    _getData() {
        const data = localStorage.getItem(this.storageKey);
        return data ? JSON.parse(data) : [];
    }

    _saveData(data) {
        localStorage.setItem(this.storageKey, JSON.stringify(data));
    }

    async list(orderBy) {
        await delay(300);
        let data = this._getData();
        if (orderBy) {
            const desc = orderBy.startsWith('-');
            const key = desc ? orderBy.substring(1) : orderBy;
            data.sort((a, b) => {
                if (a[key] < b[key]) return desc ? 1 : -1;
                if (a[key] > b[key]) return desc ? -1 : 1;
                return 0;
            });
        }
        return data;
    }

    async create(item) {
        await delay(300);
        const data = this._getData();
        const newItem = {
            id: Math.random().toString(36).substr(2, 9),
            created_date: new Date().toISOString(),
            active: true,
            ...item
        };
        data.push(newItem);
        this._saveData(data);
        return newItem;
    }

    async update(id, updates) {
        await delay(300);
        let data = this._getData();
        const index = data.findIndex(item => item.id === id);
        if (index !== -1) {
            data[index] = { ...data[index], ...updates };
            this._saveData(data);
            return data[index];
        }
        throw new Error(`Item with id ${id} not found`);
    }

    async delete(id) {
        await delay(300);
        let data = this._getData();
        const filtered = data.filter(item => item.id !== id);
        this._saveData(filtered);
        return { success: true };
    }
}

// Seed initial data if empty
const seedData = () => {
    if (!localStorage.getItem(STORAGE_KEY_PREFIX + 'staff')) {
        localStorage.setItem(STORAGE_KEY_PREFIX + 'staff', JSON.stringify([
            { id: '1', name: 'Admin User', role: 'admin', active: true, created_date: new Date().toISOString() }
        ]));
    }
    if (!localStorage.getItem(STORAGE_KEY_PREFIX + 'product')) {
        localStorage.setItem(STORAGE_KEY_PREFIX + 'product', JSON.stringify([
            { id: '1', name: 'Café Latte', price: 3500, category: 'Café', active: true, created_date: new Date().toISOString() },
            { id: '2', name: 'Cappuccino', price: 3500, category: 'Café', active: true, created_date: new Date().toISOString() },
            { id: '3', name: 'Espresso', price: 2500, category: 'Café', active: true, created_date: new Date().toISOString() }
        ]));
    }
};

// Initialize seed data (safe to run multiple times)
if (typeof window !== 'undefined') {
    seedData();
}

export const base44 = {
    entities: {
        Sale: new EntityClient('Sale'),
        Product: new EntityClient('Product'),
        Ingredient: new EntityClient('Ingredient'),
        Staff: new EntityClient('Staff'),
    },
};

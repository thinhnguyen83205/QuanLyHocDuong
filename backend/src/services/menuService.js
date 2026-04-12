const prisma = require('../lib/prisma');

/** Thứ tự hiển thị khớp UI Figma: Starter → Main → Dessert */
const CATEGORY_ORDER = ['Starter', 'Main', 'Dessert'];

function sortCategories(categories) {
  return [...categories].sort((a, b) => {
    const ia = CATEGORY_ORDER.indexOf(a.name);
    const ib = CATEGORY_ORDER.indexOf(b.name);
    if (ia === -1 && ib === -1) return a.name.localeCompare(b.name);
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });
}

/**
 * @returns {Promise<Array<{ category: string, items: Array<{id,name,description,price,image}> }>>}
 */
async function getMenuGrouped() {
  const categories = await prisma.category.findMany({
    include: {
      menuItems: {
        orderBy: { id: 'asc' },
      },
    },
  });

  const ordered = sortCategories(categories);

  return ordered.map((c) => ({
    category: c.name,
    items: c.menuItems.map((i) => ({
      id: i.id,
      name: i.name,
      description: i.description,
      price: i.price,
      image: i.image,
    })),
  }));
}

/**
 * @param {number} id
 */
async function getMenuItemById(id) {
  const item = await prisma.menuItem.findUnique({
    where: { id },
    include: { category: true },
  });
  return item;
}

/**
 * @param {{ name: string, description: string, price: number, image: string, categoryId: number }} data
 */
async function createMenuItem(data) {
  return prisma.menuItem.create({
    data: {
      name: data.name,
      description: data.description,
      price: data.price,
      image: data.image,
      categoryId: data.categoryId,
    },
    include: { category: true },
  });
}

module.exports = {
  getMenuGrouped,
  getMenuItemById,
  createMenuItem,
};

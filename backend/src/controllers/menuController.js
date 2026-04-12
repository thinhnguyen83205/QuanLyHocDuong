const menuService = require('../services/menuService');

async function getMenu(req, res) {
  try {
    const data = await menuService.getMenuGrouped();
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load menu' });
  }
}

async function getMenuItemById(req, res) {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      return res.status(400).json({ error: 'Invalid item id' });
    }

    const item = await menuService.getMenuItemById(id);
    if (!item) {
      return res.status(404).json({ error: 'Menu item not found' });
    }

    res.json({
      id: item.id,
      name: item.name,
      description: item.description,
      price: item.price,
      image: item.image,
      category: item.category.name,
      categoryId: item.categoryId,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load menu item' });
  }
}

async function createMenuItem(req, res) {
  try {
    const { name, description, price, image, categoryId } = req.body;

    if (
      typeof name !== 'string' ||
      !name.trim() ||
      typeof description !== 'string' ||
      price === undefined ||
      price === null ||
      typeof image !== 'string' ||
      categoryId === undefined ||
      categoryId === null
    ) {
      return res.status(400).json({
        error:
          'Body must include name (string), description (string), price (number), image (string), categoryId (number)',
      });
    }

    const priceNum = typeof price === 'number' ? price : Number(price);
    if (Number.isNaN(priceNum) || priceNum < 0) {
      return res.status(400).json({ error: 'price must be a non-negative number' });
    }

    const catId = typeof categoryId === 'number' ? categoryId : Number.parseInt(categoryId, 10);
    if (Number.isNaN(catId)) {
      return res.status(400).json({ error: 'categoryId must be a number' });
    }

    const created = await menuService.createMenuItem({
      name: name.trim(),
      description: description.trim(),
      price: priceNum,
      image: image.trim(),
      categoryId: catId,
    });

    res.status(201).json({
      id: created.id,
      name: created.name,
      description: created.description,
      price: created.price,
      image: created.image,
      category: created.category.name,
      categoryId: created.categoryId,
    });
  } catch (err) {
    if (err.code === 'P2003') {
      return res.status(400).json({ error: 'Invalid categoryId (foreign key)' });
    }
    console.error(err);
    res.status(500).json({ error: 'Failed to create menu item' });
  }
}

module.exports = {
  getMenu,
  getMenuItemById,
  createMenuItem,
};

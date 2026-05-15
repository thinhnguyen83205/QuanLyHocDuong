const menuService = require('../services/menuService');
const { AppError } = require('../errors/AppError');
const { asyncHandler } = require('../middleware/asyncHandler');

const getMenu = asyncHandler(async (_req, res) => {
  res.json(await menuService.getMenuGrouped());
});

const getMenuItemById = asyncHandler(async (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  if (Number.isNaN(id)) throw new AppError('Invalid item id', 400);

  const item = await menuService.getMenuItemById(id);
  if (!item) throw new AppError('Menu item not found', 404);

  res.json({
    id: item.id,
    name: item.name,
    description: item.description,
    price: item.price,
    image: item.image,
    category: item.category.name,
    categoryId: item.categoryId,
  });
});

const createMenuItem = asyncHandler(async (req, res) => {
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
    throw new AppError(
      'Body must include name (string), description (string), price (number), image (string), categoryId (number)',
      400,
    );
  }

  const priceNum = typeof price === 'number' ? price : Number(price);
  if (Number.isNaN(priceNum) || priceNum < 0) {
    throw new AppError('price must be a non-negative number', 400);
  }

  const catId = typeof categoryId === 'number' ? categoryId : Number.parseInt(categoryId, 10);
  if (Number.isNaN(catId)) throw new AppError('categoryId must be a number', 400);

  try {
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
      throw new AppError('Invalid categoryId (foreign key)', 400);
    }
    throw err;
  }
});

module.exports = { getMenu, getMenuItemById, createMenuItem };

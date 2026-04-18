const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const servicePath = path.resolve(__dirname, '../src/services/schoolService.js');
const controllerPath = path.resolve(__dirname, '../src/controllers/timetableController.js');

function createRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test('postTimetable returns 201 when create succeeds', async () => {
  const mockResult = { id: 1, classId: 1, teacherId: 2 };
  require.cache[servicePath] = {
    id: servicePath,
    filename: servicePath,
    loaded: true,
    exports: {
      createTimetable: async () => mockResult,
    },
  };
  delete require.cache[controllerPath];
  const { postTimetable } = require(controllerPath);

  const req = { body: {} };
  const res = createRes();
  await postTimetable(req, res);
  assert.equal(res.statusCode, 201);
  assert.deepEqual(res.body, mockResult);
});

test('postTimetable returns 409 on conflict from prisma P2002', async () => {
  require.cache[servicePath] = {
    id: servicePath,
    filename: servicePath,
    loaded: true,
    exports: {
      createTimetable: async () => {
        const err = new Error('duplicate');
        err.code = 'P2002';
        throw err;
      },
    },
  };
  delete require.cache[controllerPath];
  const { postTimetable } = require(controllerPath);

  const req = { body: {} };
  const res = createRes();
  await postTimetable(req, res);
  assert.equal(res.statusCode, 409);
  assert.equal(res.body?.error, 'Timetable conflict: trùng slot lớp hoặc giáo viên');
});

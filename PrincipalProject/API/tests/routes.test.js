const Koa = require('koa');
const Router = require('koa-router');
const request = require('supertest');

describe('PrincipalProject Routes', () => {
  let app;
  beforeAll(() => {
    app = new Koa();
    const router = new Router;
    router.get('/hello', ctx => {
      ctx.body = 'Hello World';
    });
    app.use(router.routes());
  });
  it('GET /hello should return Hello World', async () => {
    const response = await request(app.callback()).get('/hello');
    expect(response.text).toBe('Hello World');
    expect(response.status).toBe(200);
  });
});
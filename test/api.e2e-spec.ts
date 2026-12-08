import { PasswordHasher } from '@nestjs/authentication';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { App } from 'supertest/types.js';

let mongo: MongoMemoryServer;
let app: INestApplication<App>;

beforeAll(async () => {
  // A throwaway database: the tests never touch the development data.
  mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri();
  process.env.JWT_SECRET = 'test-secret-that-is-at-least-32-bytes-long';

  const { AppModule } = await import('../src/app.module.js');
  const { configureApp } = await import('../src/app.setup.js');
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PasswordHasher)
    .useValue(new PasswordHasher({ logN: 10 }))
    .compile();
  app = module.createNestApplication();
  configureApp(app);
  await app.init();
}, 60_000);

afterAll(async () => {
  await app?.close();
  await mongo?.stop();
});

const http = () => request(app.getHttpServer());

async function signUp(email: string) {
  const { body } = await http()
    .post('/auth/register')
    .send({ email, password: 'password123', name: 'Aarav' })
    .expect(201);
  return { Authorization: `Bearer ${body.accessToken}` };
}

const group = {
  name: 'Goa Trip',
  icon: 'trip',
  members: [
    { id: 'you', name: 'You' },
    { id: 'priya', name: 'Priya' },
  ],
};

const expense = {
  id: 'e1',
  groupId: 'g1',
  description: 'Dinner',
  amountCents: 1000,
  paidBy: 'you',
  shares: { you: 500, priya: 500 },
  date: '2026-12-07',
};

describe('accounts', () => {
  it('registers, signs in and returns the profile without the password', async () => {
    await signUp('a@example.com');
    const login = await http()
      .post('/auth/login')
      .send({ email: ' A@Example.com ', password: 'password123' })
      .expect(200);
    const me = await http()
      .get('/me')
      .set({ Authorization: `Bearer ${login.body.accessToken}` })
      .expect(200);
    expect(me.body).toEqual({
      id: expect.any(String),
      email: 'a@example.com',
      name: 'Aarav',
      avatar: '',
    });
  });

  it('changes the name and profile icon independently', async () => {
    const auth = await signUp('icon@example.com');
    const patch = (body: object) => http().patch('/me').set(auth).send(body);
    await patch({ avatar: '🦊' }).expect(200);
    const renamed = await patch({ name: 'Zed' }).expect(200);
    expect(renamed.body).toMatchObject({ name: 'Zed', avatar: '🦊' });
    await patch({ avatar: 'not-an-icon' }).expect(400);
    await patch({ avatar: null }).expect(400);
    await patch({ name: null }).expect(400);
    const cleared = await patch({ avatar: '' }).expect(200);
    expect(cleared.body).toMatchObject({ name: 'Zed', avatar: '' });
  });

  it('rejects duplicates, bad passwords and missing tokens', async () => {
    await signUp('dup@example.com');
    const again = { email: 'dup@example.com', password: 'password123', name: '' };
    await http().post('/auth/register').send(again).expect(409);
    await http()
      .post('/auth/register')
      .send({ ...again, email: 'new@example.com', password: 'short' })
      .expect(400);
    await http()
      .post('/auth/login')
      .send({ email: 'dup@example.com', password: 'wrong-password' })
      .expect(401);
    await http().get('/data').expect(401);
    await http().get('/data').set({ Authorization: 'Bearer nonsense' }).expect(401);
  });
});

describe('ledger', () => {
  it('stores groups, expenses and payments, and a retry adds nothing', async () => {
    const auth = await signUp('ledger@example.com');
    await http().put('/groups/g1').set(auth).send(group).expect(200);
    await http().post('/expenses').set(auth).send(expense).expect(201);
    await http().post('/expenses').set(auth).send(expense).expect(201);
    const payment = {
      id: 'p1',
      groupId: 'g1',
      from: 'priya',
      to: 'you',
      amountCents: 200,
      method: 'upi',
      note: '',
    };
    await http().post('/payments').set(auth).send(payment).expect(201);

    const { body } = await http().get('/data').set(auth).expect(200);
    expect(body.groups).toHaveLength(1);
    expect(body.expenses).toEqual([{ ...expense, createdAt: expect.any(Number) }]);
    expect(body.payments).toEqual([{ ...payment, createdAt: expect.any(Number) }]);

    await http().delete('/groups/g1').set(auth).expect(204);
    const after = await http().get('/data').set(auth).expect(200);
    expect(after.body).toEqual({ groups: [], expenses: [], payments: [] });
  });

  it('rejects data that does not add up', async () => {
    const auth = await signUp('rules@example.com');
    await http().put('/groups/g1').set(auth).send(group).expect(200);
    const bad = [
      { ...expense, shares: { you: 500 } },
      { ...expense, shares: { you: 500, stranger: 500 } },
      { ...expense, shares: { you: 1001, priya: -1 } },
      { ...expense, paidBy: 'stranger' },
      { ...expense, amountCents: 10.5 },
      { ...expense, date: '2026-02-30' },
      { ...expense, owner: 'someone-else' },
    ];
    for (const body of bad) await http().post('/expenses').set(auth).send(body).expect(400);

    await http()
      .put('/groups/g2')
      .set(auth)
      .send({ ...group, members: [group.members[1], { id: 'k', name: 'Karan' }] })
      .expect(400);

    await http().post('/expenses').set(auth).send(expense).expect(201);
    await http()
      .put('/groups/g1')
      .set(auth)
      .send({ ...group, members: [group.members[0], { id: 'k', name: 'Karan' }] })
      .expect(409);
  });

  it('edits an expense without moving or duplicating it', async () => {
    const auth = await signUp('edit@example.com');
    await http().put('/groups/g1').set(auth).send(group).expect(200);
    await http().put('/groups/g2').set(auth).send(group).expect(200);
    const added = await http().post('/expenses').set(auth).send(expense).expect(201);
    const edited = {
      ...expense,
      description: 'Lunch',
      amountCents: 900,
      paidBy: 'priya',
      shares: { you: 900 },
    };
    await http().put('/expenses/e1').set(auth).send(edited).expect(200);

    await http().put('/expenses/e1').set(auth).send({ ...edited, shares: { you: 1 } }).expect(400);
    await http().put('/expenses/other').set(auth).send(edited).expect(400);
    await http().put('/expenses/e1').set(auth).send({ ...edited, groupId: 'g2' }).expect(404);
    await http().put('/expenses/e2').set(auth).send({ ...edited, id: 'e2' }).expect(404);
    const stranger = await signUp('stranger@example.com');
    await http().put('/groups/g1').set(stranger).send(group).expect(200);
    await http().put('/expenses/e1').set(stranger).send(edited).expect(404);

    const { body } = await http().get('/data').set(auth).expect(200);
    expect(body.expenses).toEqual([{ ...edited, createdAt: added.body.createdAt }]);
  });

  it('keeps accounts apart', async () => {
    const mine = await signUp('mine@example.com');
    const theirs = await signUp('theirs@example.com');
    await http().put('/groups/g1').set(mine).send(group).expect(200);
    await http().post('/expenses').set(mine).send(expense).expect(201);

    const seen = await http().get('/data').set(theirs).expect(200);
    expect(seen.body).toEqual({ groups: [], expenses: [], payments: [] });
    await http().post('/expenses').set(theirs).send(expense).expect(404);
    await http().delete('/expenses/e1').set(theirs).expect(404);
    await http().delete('/groups/g1').set(theirs).expect(404);
    await http().delete('/data').set(theirs).expect(204);

    const still = await http().get('/data').set(mine).expect(200);
    expect(still.body.expenses).toHaveLength(1);
  });
});

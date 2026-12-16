import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app.js';

describe('Course Registration System REST API & SQLite Integration', () => {
  let server;
  let baseUrl;
  let db;
  let tempDir;

  before(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'crs-test-'));
    const testDbPath = path.join(tempDir, 'test.db');
    const created = createApp({ dbPath: testDbPath });
    db = created.db;

    await new Promise((resolve) => {
      server = created.app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  async function api(pathname, options = {}) {
    const res = await fetch(`${baseUrl}${pathname}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    const data = await res.json();
    return { status: res.status, data };
  }

  it('serves live stats and seeded courses (at least 8)', async () => {
    const stats = await api('/api/stats');
    assert.equal(stats.status, 200);
    assert.ok(stats.data.totalCourses >= 8);
    assert.ok(stats.data.totalStudents >= 1);

    const courses = await api('/api/courses');
    assert.equal(courses.status, 200);
    assert.ok(courses.data.courses.length >= 8);
  });

  it('registers a new student, prevents duplicate email, and logs in', async () => {
    const reg = await api('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        studentId: 'STU2026999',
        name: 'Test Student',
        email: 'teststudent@university.edu',
        password: 'Password123!',
        department: 'Computer Science',
      }),
    });
    assert.equal(reg.status, 201);
    assert.ok(reg.data.token);
    assert.equal(reg.data.user.studentId, 'STU2026999');

    const dup = await api('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        studentId: 'STU2026998',
        name: 'Dup Email',
        email: 'teststudent@university.edu',
        password: 'Password123!',
      }),
    });
    assert.equal(dup.status, 409);

    const login = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        identifier: 'teststudent@university.edu',
        password: 'Password123!',
      }),
    });
    assert.equal(login.status, 200);
    assert.ok(login.data.token);
  });

  it('blocks unauthorized access to student registrations and admin routes', async () => {
    const unauthReg = await api('/api/registrations');
    assert.equal(unauthReg.status, 401);

    const studentLogin = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        identifier: 'aarav@university.edu',
        password: 'Student@123',
      }),
    });
    const studentToken = studentLogin.data.token;

    const studentOnAdmin = await api('/api/admin/courses', {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(studentOnAdmin.status, 403);
  });

  it('registers and drops courses while updating available seats atomically', async () => {
    const login = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        identifier: 'teststudent@university.edu',
        password: 'Password123!',
      }),
    });
    const token = login.data.token;

    const coursesRes = await api('/api/courses?search=CS310');
    const cs310 = coursesRes.data.courses.find((c) => c.course_code === 'CS310');
    const initialSeats = cs310.available_seats;

    // Register
    const enroll = await api('/api/registrations', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ courseId: cs310.id }),
    });
    assert.equal(enroll.status, 201);
    assert.equal(enroll.data.course.available_seats, initialSeats - 1);

    // Prevent duplicate registration
    const dupEnroll = await api('/api/registrations', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ courseId: cs310.id }),
    });
    assert.equal(dupEnroll.status, 409);

    // Drop course
    const drop = await api(`/api/registrations/${cs310.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(drop.status, 200);
    assert.equal(drop.data.course.available_seats, initialSeats);
  });

  it('prevents overbooking under simultaneous concurrent registrations', async () => {
    const adminLogin = await api('/api/auth/admin/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'admin@university.edu',
        password: 'Admin@123',
      }),
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = adminLogin.data.token;

    // Create a 1-seat course
    const createCourse = await api('/api/admin/courses', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        course_code: 'CS499',
        title: 'Quantum Computing Seminar',
        description: 'Special seminar with strictly 1 seat available for concurrency check.',
        department: 'Computer Science',
        instructor: 'Dr. Grace Hopper',
        credits: 3,
        max_capacity: 1,
        schedule: 'Fri • 10:00 AM - 12:00 PM',
      }),
    });
    assert.equal(createCourse.status, 201);
    const courseId = createCourse.data.course.id;

    // Register 4 fresh students and attempt simultaneous enrollment
    const tokens = [];
    for (let i = 1; i <= 4; i += 1) {
      const r = await api('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          studentId: `CONC20260${i}`,
          name: `Concurrent Student ${i}`,
          email: `conc${i}@university.edu`,
          password: 'Password123!',
        }),
      });
      tokens.push(r.data.token);
    }

    const attempts = await Promise.all(
      tokens.map((t) =>
        api('/api/registrations', {
          method: 'POST',
          headers: { Authorization: `Bearer ${t}` },
          body: JSON.stringify({ courseId }),
        })
      )
    );

    const successes = attempts.filter((a) => a.status === 201);
    const conflicts = attempts.filter((a) => a.status === 409);

    assert.equal(successes.length, 1);
    assert.equal(conflicts.length, 3);

    const courseCheck = await api(`/api/courses/${courseId}`);
    assert.equal(courseCheck.data.course.available_seats, 0);
  });

  it('supports admin course update, capacity guard, students view, and deletion', async () => {
    const adminLogin = await api('/api/auth/admin/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'admin@university.edu',
        password: 'Admin@123',
      }),
    });
    const adminToken = adminLogin.data.token;

    // Create course
    const created = await api('/api/admin/courses', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        course_code: 'HIST105',
        title: 'History of Computing',
        description: 'Evolution of mechanical calculators to modern cloud computing systems.',
        department: 'Engineering',
        instructor: 'Prof. Alan Turing',
        credits: 3,
        max_capacity: 10,
        schedule: 'Mon / Wed • 01:00 PM - 02:30 PM',
      }),
    });
    assert.equal(created.status, 201);
    const id = created.data.course.id;

    // Edit course
    const updated = await api(`/api/admin/courses/${id}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        course_code: 'HIST105',
        title: 'History of Modern Computing',
        description: 'Evolution of mechanical calculators to modern distributed cloud systems.',
        department: 'Engineering',
        instructor: 'Prof. Alan Turing',
        credits: 3,
        max_capacity: 15,
        schedule: 'Mon / Wed • 01:00 PM - 02:30 PM',
      }),
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.course.available_seats, 15);

    // View students & enrollments
    const studentsRes = await api('/api/admin/students', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(studentsRes.status, 200);
    assert.ok(studentsRes.data.students.length >= 4);

    // Delete course
    const delRes = await api(`/api/admin/courses/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(delRes.status, 200);
  });
});

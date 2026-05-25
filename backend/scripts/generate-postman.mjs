import crypto from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const postmanDir = path.join(rootDir, 'postman');

function script(exec) {
  return {
    type: 'text/javascript',
    exec,
  };
}

function jsonBody(body) {
  return {
    mode: 'raw',
    raw: JSON.stringify(body, null, 2),
    options: {
      raw: {
        language: 'json',
      },
    },
  };
}

function requestItem({
  name,
  method,
  path: routePath,
  body,
  description,
  noAuth = false,
  prerequest = [],
  tests = [],
}) {
  const item = {
    name,
    request: {
      method,
      header: body
        ? [
            {
              key: 'Content-Type',
              value: 'application/json',
            },
          ]
        : [],
      url: `{{baseUrl}}{{apiPrefix}}${routePath}`,
      description,
    },
  };

  if (body) {
    item.request.body = jsonBody(body);
  }

  if (noAuth) {
    item.request.auth = { type: 'noauth' };
  }

  const event = [];

  if (prerequest.length > 0) {
    event.push({
      listen: 'prerequest',
      script: script(prerequest),
    });
  }

  if (tests.length > 0) {
    event.push({
      listen: 'test',
      script: script(tests),
    });
  }

  if (event.length > 0) {
    item.event = event;
  }

  return item;
}

function folder(name, description, items) {
  return {
    name,
    description,
    item: items,
  };
}

function successTests(statusCode, extra = []) {
  return [
    `pm.test("Status is ${statusCode}", function () {`,
    `  pm.response.to.have.status(${statusCode});`,
    `});`,
    `const json = pm.response.json();`,
    `pm.test("success is true", function () {`,
    `  pm.expect(json.success).to.eql(true);`,
    `});`,
    ...extra,
  ];
}

function expectedBadRequestTests(message) {
  return [
    `pm.test("Status is 400", function () {`,
    `  pm.response.to.have.status(400);`,
    `});`,
    `const json = pm.response.json();`,
    `pm.test("Route is intentionally unavailable for now", function () {`,
    `  pm.expect(json.success).to.eql(false);`,
    `  pm.expect(json.error.code).to.eql("BAD_REQUEST");`,
    `  pm.expect(json.error.message).to.include(${JSON.stringify(message)});`,
    `});`,
  ];
}

const loginStoreScript = (userIdVar) =>
  successTests(200, [
    `pm.collectionVariables.set("accessToken", json.data.accessToken);`,
    `pm.collectionVariables.set("currentRole", json.data.user.role);`,
    `pm.collectionVariables.set("currentUserId", json.data.user.id);`,
    `pm.collectionVariables.set("currentUserEmail", json.data.user.email);`,
    `if (json.data.user.institutionId) {`,
    `  pm.collectionVariables.set("institutionId", json.data.user.institutionId);`,
    `}`,
    `if (${JSON.stringify(userIdVar)}) {`,
    `  pm.collectionVariables.set(${JSON.stringify(userIdVar)}, json.data.user.id);`,
    `}`,
  ]);

const authFolder = folder('Auth', 'Authentication and session-management requests.', [
  requestItem({
    name: 'Login as Super Admin',
    method: 'POST',
    path: '/auth/login',
    noAuth: true,
    body: {
      email: '{{superAdminEmail}}',
      password: '{{superAdminPassword}}',
    },
    description: 'Logs in as the seeded super admin and stores the access token.',
    tests: loginStoreScript('superAdminUserId'),
  }),
  requestItem({
    name: 'Login as Admin',
    method: 'POST',
    path: '/auth/login',
    noAuth: true,
    body: {
      email: '{{adminEmail}}',
      password: '{{adminPassword}}',
    },
    description: 'Logs in as the seeded institution admin and stores the access token.',
    tests: loginStoreScript('adminUserId'),
  }),
  requestItem({
    name: 'Login as Coordinator',
    method: 'POST',
    path: '/auth/login',
    noAuth: true,
    body: {
      email: '{{coordinatorEmail}}',
      password: '{{coordinatorPassword}}',
    },
    description: 'Logs in as the seeded classroom coordinator.',
    tests: loginStoreScript('coordinatorUserId'),
  }),
  requestItem({
    name: 'Login as Teacher',
    method: 'POST',
    path: '/auth/login',
    noAuth: true,
    body: {
      email: '{{teacherEmail}}',
      password: '{{teacherPassword}}',
    },
    description: 'Logs in as the seeded teacher member.',
    tests: loginStoreScript('teacherUserId'),
  }),
  requestItem({
    name: 'Login as Student',
    method: 'POST',
    path: '/auth/login',
    noAuth: true,
    body: {
      email: '{{studentEmail}}',
      password: '{{studentPassword}}',
    },
    description: 'Logs in as the seeded student user.',
    tests: loginStoreScript('studentUserId'),
  }),
  requestItem({
    name: 'Refresh Current Session',
    method: 'POST',
    path: '/auth/refresh',
    noAuth: true,
    description:
      'Uses the refresh_token cookie stored by Postman. Keep the cookie jar enabled when using this request.',
    tests: successTests(200, [
      `pm.collectionVariables.set("accessToken", json.data.accessToken);`,
      `pm.collectionVariables.set("currentRole", json.data.user.role);`,
      `pm.collectionVariables.set("currentUserId", json.data.user.id);`,
    ]),
  }),
  requestItem({
    name: 'Logout Current Session',
    method: 'POST',
    path: '/auth/logout',
    description: 'Revokes the current refresh token session and clears the stored bearer token variable.',
    tests: successTests(200, [
      `pm.collectionVariables.unset("accessToken");`,
      `pm.collectionVariables.unset("currentRole");`,
    ]),
  }),
  requestItem({
    name: 'Logout All Sessions',
    method: 'POST',
    path: '/auth/logout-all',
    description: 'Revokes all active refresh token sessions for the current user.',
    tests: successTests(200, [
      `pm.collectionVariables.unset("accessToken");`,
      `pm.collectionVariables.unset("currentRole");`,
    ]),
  }),
  requestItem({
    name: 'Register From Invitation Token (Manual)',
    method: 'POST',
    path: '/auth/register',
    noAuth: true,
    description:
      'Manual flow. Set the inviteToken environment variable before running this request. The API does not expose invite tokens in invitation list responses.',
    prerequest: [
      `const token = pm.environment.get("inviteToken");`,
      `if (!token) {`,
      `  throw new Error("Set the inviteToken environment variable before running this request.");`,
      `}`,
    ],
    body: {
      token: '{{inviteToken}}',
      fullName: 'Postman Invited Student',
      password: 'SecurePass1!',
    },
    tests: successTests(201, [
      `pm.collectionVariables.set("accessToken", json.data.accessToken);`,
      `pm.collectionVariables.set("currentRole", json.data.user.role);`,
      `pm.collectionVariables.set("currentUserId", json.data.user.id);`,
      `pm.collectionVariables.set("studentUserId", json.data.user.id);`,
    ]),
  }),
  requestItem({
    name: 'Forgot Password (Expected 400)',
    method: 'POST',
    path: '/auth/forgot-password',
    noAuth: true,
    description:
      'This route is intentionally stubbed in the current implementation because the Domains 1-3 schema does not include password-reset token storage.',
    body: {
      email: '{{adminEmail}}',
    },
    tests: expectedBadRequestTests('Forgot-password flow requires password reset token storage'),
  }),
  requestItem({
    name: 'Reset Password (Expected 400)',
    method: 'POST',
    path: '/auth/reset-password',
    noAuth: true,
    description:
      'This route is intentionally stubbed in the current implementation because the Domains 1-3 schema does not include password-reset token storage.',
    body: {
      token: 'manual-reset-token',
      password: 'SecurePass1!',
    },
    tests: expectedBadRequestTests('Reset-password flow is not implemented'),
  }),
  requestItem({
    name: 'Google Login (Expected 400)',
    method: 'POST',
    path: '/auth/google',
    noAuth: true,
    description:
      'This route is intentionally stubbed in the current implementation because Google ID-token verification is not configured locally.',
    body: {
      idToken: 'manual-google-id-token',
    },
    tests: expectedBadRequestTests('Google login is not implemented'),
  }),
]);

const institutionsFolder = folder(
  'Institutions',
  'Super-admin-only institution management. Run the login request at the top of this folder first.',
  [
    requestItem({
      name: 'Login as Super Admin',
      method: 'POST',
      path: '/auth/login',
      noAuth: true,
      body: {
        email: '{{superAdminEmail}}',
        password: '{{superAdminPassword}}',
      },
      tests: loginStoreScript('superAdminUserId'),
    }),
    requestItem({
      name: 'List Institutions',
      method: 'GET',
      path: '/institutions',
      description: 'Lists all institutions. Saves the first institution ID into institutionId if needed.',
      tests: successTests(200, [
        `pm.test("Institution list is an array", function () {`,
        `  pm.expect(json.data).to.be.an("array");`,
        `});`,
        `if (json.data.length > 0 && !pm.collectionVariables.get("institutionId")) {`,
        `  pm.collectionVariables.set("institutionId", json.data[0].id);`,
        `}`,
      ]),
    }),
    requestItem({
      name: 'Create Institution',
      method: 'POST',
      path: '/institutions',
      description: 'Creates a unique institution for Postman CRUD checks.',
      prerequest: [
        `const suffix = Date.now();`,
        `pm.collectionVariables.set("createdInstitutionName", "Postman Institution " + suffix);`,
        `pm.collectionVariables.set("createdInstitutionDomain", "postman-" + suffix + ".edu");`,
        `pm.collectionVariables.set("createdInstitutionBucket", "postman-bucket-" + suffix);`,
      ],
      body: {
        name: '{{createdInstitutionName}}',
        domain: '{{createdInstitutionDomain}}',
        storageBucketName: null,
      },
      tests: successTests(201, [
        `pm.collectionVariables.set("createdInstitutionId", json.data.id);`,
      ]),
    }),
    requestItem({
      name: 'Get Created Institution',
      method: 'GET',
      path: '/institutions/{{createdInstitutionId}}',
      description: 'Fetches the institution created by the previous request.',
      tests: successTests(200, [
        `pm.test("Returned institution matches stored ID", function () {`,
        `  pm.expect(json.data.id).to.eql(pm.collectionVariables.get("createdInstitutionId"));`,
        `});`,
      ]),
    }),
    requestItem({
      name: 'Update Created Institution',
      method: 'PATCH',
      path: '/institutions/{{createdInstitutionId}}',
      description: 'Updates the Postman-created institution.',
      body: {
        name: '{{createdInstitutionName}} Updated',
        domain: '{{createdInstitutionDomain}}',
        storageBucketName: '{{createdInstitutionBucket}}',
        isActive: true,
      },
      tests: successTests(200, [
        `pm.test("Institution name was updated", function () {`,
        `  pm.expect(json.data.name).to.include("Updated");`,
        `});`,
      ]),
    }),
    requestItem({
      name: 'Deactivate Created Institution',
      method: 'DELETE',
      path: '/institutions/{{createdInstitutionId}}',
      description: 'Soft-deactivates the institution created by Postman.',
      tests: successTests(200, [
        `pm.test("Institution is inactive", function () {`,
        `  pm.expect(json.data.isActive).to.eql(false);`,
        `});`,
      ]),
    }),
  ],
);

const usersFolder = folder(
  'Users',
  'Admin/super-admin user management, including /users/me. Run the admin login request first.',
  [
    requestItem({
      name: 'Login as Admin',
      method: 'POST',
      path: '/auth/login',
      noAuth: true,
      body: {
        email: '{{adminEmail}}',
        password: '{{adminPassword}}',
      },
      tests: loginStoreScript('adminUserId'),
    }),
    requestItem({
      name: 'Get My Profile',
      method: 'GET',
      path: '/users/me',
      tests: successTests(200, [
        `pm.test("Current profile email matches admin email", function () {`,
        `  pm.expect(json.data.email).to.eql(pm.environment.get("adminEmail"));`,
        `});`,
      ]),
    }),
    requestItem({
      name: 'Update My Profile',
      method: 'PATCH',
      path: '/users/me',
      description: 'Sends a safe no-op style profile update to verify the endpoint.',
      body: {
        fullName: 'Demo School Principal',
      },
      tests: successTests(200, [
        `pm.test("Full name is present", function () {`,
        `  pm.expect(json.data.fullName).to.be.a("string");`,
        `});`,
      ]),
    }),
    requestItem({
      name: 'List Users In Institution',
      method: 'GET',
      path: '/institutions/{{institutionId}}/users?limit=100&offset=0',
      description: 'Lists users and saves common seeded IDs for other folders.',
      tests: successTests(200, [
        `pm.test("User list is an array", function () {`,
        `  pm.expect(json.data).to.be.an("array");`,
        `});`,
        `const users = json.data;`,
        `const byEmail = (email) => users.find((user) => user.email === email);`,
        `const coordinator = byEmail(pm.environment.get("coordinatorEmail"));`,
        `const teacher = byEmail(pm.environment.get("teacherEmail"));`,
        `const student = byEmail(pm.environment.get("studentEmail"));`,
        `if (coordinator) pm.collectionVariables.set("coordinatorUserId", coordinator.id);`,
        `if (teacher) pm.collectionVariables.set("teacherUserId", teacher.id);`,
        `if (student) pm.collectionVariables.set("studentUserId", student.id);`,
      ]),
    }),
    requestItem({
      name: 'Create Staff User',
      method: 'POST',
      path: '/institutions/{{institutionId}}/users',
      description: 'Creates a unique staff user for CRUD verification.',
      prerequest: [
        `const suffix = Date.now();`,
        `pm.collectionVariables.set("managedUserEmail", "postman.staff." + suffix + "@example.com");`,
        `pm.collectionVariables.set("managedUserName", "Postman Staff " + suffix);`,
      ],
      body: {
        email: '{{managedUserEmail}}',
        fullName: '{{managedUserName}}',
        role: 'staff',
        password: 'VideoEval@Postman1',
      },
      tests: successTests(201, [
        `pm.collectionVariables.set("managedUserId", json.data.id);`,
      ]),
    }),
    requestItem({
      name: 'Get Created User',
      method: 'GET',
      path: '/users/{{managedUserId}}',
      tests: successTests(200, [
        `pm.test("Managed user matches stored ID", function () {`,
        `  pm.expect(json.data.id).to.eql(pm.collectionVariables.get("managedUserId"));`,
        `});`,
      ]),
    }),
    requestItem({
      name: 'Update Created User',
      method: 'PATCH',
      path: '/users/{{managedUserId}}',
      body: {
        fullName: '{{managedUserName}} Updated',
        isActive: true,
      },
      tests: successTests(200, [
        `pm.test("Managed user name was updated", function () {`,
        `  pm.expect(json.data.fullName).to.include("Updated");`,
        `});`,
      ]),
    }),
    requestItem({
      name: 'Soft Delete Created User',
      method: 'DELETE',
      path: '/users/{{managedUserId}}',
      tests: successTests(200, [
        `pm.test("Managed user is soft deleted", function () {`,
        `  pm.expect(json.data.deletedAt).to.be.ok;`,
        `});`,
        `pm.collectionVariables.unset("managedUserId");`,
      ]),
    }),
  ],
);

const classroomsFolder = folder(
  'Classrooms',
  'Classroom, roster, join-code, and status testing. Run the requests in order.',
  [
    requestItem({
      name: 'Login as Admin',
      method: 'POST',
      path: '/auth/login',
      noAuth: true,
      body: {
        email: '{{adminEmail}}',
        password: '{{adminPassword}}',
      },
      tests: loginStoreScript('adminUserId'),
    }),
    requestItem({
      name: 'List Users In Institution',
      method: 'GET',
      path: '/institutions/{{institutionId}}/users?limit=100&offset=0',
      tests: successTests(200, [
        `const users = json.data;`,
        `const byEmail = (email) => users.find((user) => user.email === email);`,
        `const teacher = byEmail(pm.environment.get("teacherEmail"));`,
        `const student = byEmail(pm.environment.get("studentEmail"));`,
        `const coordinator = byEmail(pm.environment.get("coordinatorEmail"));`,
        `if (teacher) pm.collectionVariables.set("teacherUserId", teacher.id);`,
        `if (student) pm.collectionVariables.set("studentUserId", student.id);`,
        `if (coordinator) pm.collectionVariables.set("coordinatorUserId", coordinator.id);`,
      ]),
    }),
    requestItem({
      name: 'Login as Coordinator',
      method: 'POST',
      path: '/auth/login',
      noAuth: true,
      body: {
        email: '{{coordinatorEmail}}',
        password: '{{coordinatorPassword}}',
      },
      tests: loginStoreScript('coordinatorUserId'),
    }),
    requestItem({
      name: 'List Seeded Classrooms',
      method: 'GET',
      path: '/classrooms?limit=100&offset=0',
      description: 'Lists classrooms and stores the seeded classroom ID and join code.',
      tests: successTests(200, [
        `const classrooms = json.data;`,
        `const seeded = classrooms.find((classroom) => classroom.joinCode === "DEMO01") || classrooms[0];`,
        `if (seeded) {`,
        `  pm.collectionVariables.set("classroomId", seeded.id);`,
        `  pm.collectionVariables.set("classroomJoinCode", seeded.joinCode);`,
        `}`,
      ]),
    }),
    requestItem({
      name: 'Create Classroom',
      method: 'POST',
      path: '/classrooms',
      prerequest: [
        `const suffix = Date.now();`,
        `pm.collectionVariables.set("createdClassroomName", "Postman Classroom " + suffix);`,
      ],
      body: {
        name: '{{createdClassroomName}}',
        subjectCode: 'POST101',
        description: 'Classroom created by the Postman regression collection.',
      },
      tests: successTests(201, [
        `pm.collectionVariables.set("createdClassroomId", json.data.id);`,
        `pm.collectionVariables.set("createdClassroomJoinCode", json.data.joinCode);`,
      ]),
    }),
    requestItem({
      name: 'Get Created Classroom',
      method: 'GET',
      path: '/classrooms/{{createdClassroomId}}',
      tests: successTests(200),
    }),
    requestItem({
      name: 'Update Created Classroom',
      method: 'PATCH',
      path: '/classrooms/{{createdClassroomId}}',
      body: {
        name: '{{createdClassroomName}} Updated',
        subjectCode: 'POST201',
        description: 'Updated by Postman.',
      },
      tests: successTests(200, [
        `pm.test("Created classroom name was updated", function () {`,
        `  pm.expect(json.data.name).to.include("Updated");`,
        `});`,
      ]),
    }),
    requestItem({
      name: 'Reset Join Code',
      method: 'POST',
      path: '/classrooms/{{createdClassroomId}}/join-code/reset',
      tests: successTests(200, [
        `pm.collectionVariables.set("createdClassroomJoinCode", json.data.joinCode);`,
      ]),
    }),
    requestItem({
      name: 'Add Teacher To Created Classroom',
      method: 'POST',
      path: '/classrooms/{{createdClassroomId}}/teachers',
      body: {
        userId: '{{teacherUserId}}',
      },
      tests: successTests(201),
    }),
    requestItem({
      name: 'Login as Student',
      method: 'POST',
      path: '/auth/login',
      noAuth: true,
      body: {
        email: '{{studentEmail}}',
        password: '{{studentPassword}}',
      },
      tests: loginStoreScript('studentUserId'),
    }),
    requestItem({
      name: 'Join Created Classroom',
      method: 'POST',
      path: '/classrooms/join',
      body: {
        joinCode: '{{createdClassroomJoinCode}}',
      },
      tests: successTests(201),
    }),
    requestItem({
      name: 'Login as Coordinator Again',
      method: 'POST',
      path: '/auth/login',
      noAuth: true,
      body: {
        email: '{{coordinatorEmail}}',
        password: '{{coordinatorPassword}}',
      },
      tests: loginStoreScript('coordinatorUserId'),
    }),
    requestItem({
      name: 'Get Created Classroom Members',
      method: 'GET',
      path: '/classrooms/{{createdClassroomId}}/members',
      tests: successTests(200, [
        `pm.test("Teachers and students arrays are present", function () {`,
        `  pm.expect(json.data.teachers).to.be.an("array");`,
        `  pm.expect(json.data.students).to.be.an("array");`,
        `});`,
      ]),
    }),
    requestItem({
      name: 'Remove Teacher From Created Classroom',
      method: 'DELETE',
      path: '/classrooms/{{createdClassroomId}}/teachers/{{teacherUserId}}',
      tests: successTests(200),
    }),
    requestItem({
      name: 'Remove Student From Created Classroom',
      method: 'DELETE',
      path: '/classrooms/{{createdClassroomId}}/students/{{studentUserId}}',
      tests: successTests(200),
    }),
    requestItem({
      name: 'Archive Created Classroom',
      method: 'PATCH',
      path: '/classrooms/{{createdClassroomId}}/status',
      body: {
        status: 'archived',
      },
      tests: successTests(200, [
        `pm.test("Classroom is archived", function () {`,
        `  pm.expect(json.data.status).to.eql("archived");`,
        `});`,
      ]),
    }),
    requestItem({
      name: 'Delete Created Classroom',
      method: 'DELETE',
      path: '/classrooms/{{createdClassroomId}}',
      tests: successTests(200, [
        `pm.test("Classroom delete endpoint returned deleted state", function () {`,
        `  pm.expect(json.data.status).to.eql("deleted");`,
        `});`,
      ]),
    }),
  ],
);

const invitationsFolder = folder(
  'Invitations',
  'Invitation list/send/revoke flow. Token validation is manual because tokens are not returned by the API.',
  [
    requestItem({
      name: 'Login as Coordinator',
      method: 'POST',
      path: '/auth/login',
      noAuth: true,
      body: {
        email: '{{coordinatorEmail}}',
        password: '{{coordinatorPassword}}',
      },
      tests: loginStoreScript('coordinatorUserId'),
    }),
    requestItem({
      name: 'List Seeded Classrooms',
      method: 'GET',
      path: '/classrooms?limit=100&offset=0',
      tests: successTests(200, [
        `const classrooms = json.data;`,
        `const seeded = classrooms.find((classroom) => classroom.joinCode === "DEMO01") || classrooms[0];`,
        `if (seeded) {`,
        `  pm.collectionVariables.set("classroomId", seeded.id);`,
        `}`,
      ]),
    }),
    requestItem({
      name: 'Send Invitation',
      method: 'POST',
      path: '/classrooms/{{classroomId}}/invitations',
      prerequest: [
        `pm.collectionVariables.set("invitedStudentEmail", "postman.student." + Date.now() + "@example.com");`,
      ],
      body: {
        emails: ['{{invitedStudentEmail}}'],
      },
      tests: successTests(201, [
        `pm.test("Queued invitations count is at least one", function () {`,
        `  pm.expect(json.data.queued).to.be.at.least(1);`,
        `});`,
      ]),
    }),
    requestItem({
      name: 'List Invitations',
      method: 'GET',
      path: '/classrooms/{{classroomId}}/invitations',
      tests: successTests(200, [
        `const invitations = json.data;`,
        `const target = invitations.find((invitation) => invitation.email === pm.collectionVariables.get("invitedStudentEmail")) || invitations[0];`,
        `if (target) {`,
        `  pm.collectionVariables.set("invitationId", target.id);`,
        `}`,
      ]),
    }),
    requestItem({
      name: 'Revoke Invitation',
      method: 'DELETE',
      path: '/invitations/{{invitationId}}',
      tests: successTests(200, [
        `pm.test("Invitation is revoked", function () {`,
        `  pm.expect(json.data.status).to.eql("revoked");`,
        `});`,
      ]),
    }),
    requestItem({
      name: 'Validate Invitation Token (Manual)',
      method: 'GET',
      path: '/invitations/validate?token={{inviteToken}}',
      noAuth: true,
      description:
        'Manual step. Set inviteToken in the imported environment using an actual token captured from email or the database.',
      prerequest: [
        `const token = pm.environment.get("inviteToken");`,
        `if (!token) {`,
        `  throw new Error("Set the inviteToken environment variable before running this request.");`,
        `}`,
      ],
      tests: successTests(200, [
        `pm.test("Invitation validation returns a boolean flag", function () {`,
        `  pm.expect(json.data.isValid).to.be.a("boolean");`,
        `});`,
      ]),
    }),
  ],
);

const assignmentsFolder = folder(
  'Assignments',
  'Assignment, rubric, and attachment endpoints. Run this folder in order.',
  [
    requestItem({
      name: 'Login as Coordinator',
      method: 'POST',
      path: '/auth/login',
      noAuth: true,
      body: {
        email: '{{coordinatorEmail}}',
        password: '{{coordinatorPassword}}',
      },
      tests: loginStoreScript('coordinatorUserId'),
    }),
    requestItem({
      name: 'List Seeded Classrooms',
      method: 'GET',
      path: '/classrooms?limit=100&offset=0',
      tests: successTests(200, [
        `const classrooms = json.data;`,
        `const seeded = classrooms.find((classroom) => classroom.joinCode === "DEMO01") || classrooms[0];`,
        `if (seeded) {`,
        `  pm.collectionVariables.set("classroomId", seeded.id);`,
        `}`,
      ]),
    }),
    requestItem({
      name: 'List Assignments In Classroom',
      method: 'GET',
      path: '/classrooms/{{classroomId}}/assignments',
      tests: successTests(200, [
        `pm.test("Assignments list is an array", function () {`,
        `  pm.expect(json.data).to.be.an("array");`,
        `});`,
        `if (json.data.length > 0) {`,
        `  pm.collectionVariables.set("seededAssignmentId", json.data[0].id);`,
        `}`,
      ]),
    }),
    requestItem({
      name: 'Create Draft Assignment',
      method: 'POST',
      path: '/classrooms/{{classroomId}}/assignments',
      prerequest: [
        `const now = new Date();`,
        `const deadline = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);`,
        `const extended = new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000);`,
        `const suffix = Date.now();`,
        `pm.collectionVariables.set("assignmentDeadlineIso", deadline.toISOString());`,
        `pm.collectionVariables.set("assignmentExtendedDeadlineIso", extended.toISOString());`,
        `pm.collectionVariables.set("assignmentTitle", "Postman Assignment " + suffix);`,
      ],
      body: {
        title: '{{assignmentTitle}}',
        description:
          'Create a short presentation about renewable energy sources, their challenges, and their social impact. Mention at least two energy sources and cite specific evidence.',
        totalMarks: 100,
        deadline: '{{assignmentDeadlineIso}}',
        allowResubmission: true,
        weightContentRelevance: 50,
        weightFactualAccuracy: 30,
        weightVisualRelevance: 20,
        rubricCriteria: [
          {
            name: 'Topic Coverage',
            description: 'The student must cover multiple renewable energy types and explain them clearly.',
            weightPercentage: 50,
            sortOrder: 1,
          },
          {
            name: 'Evidence Quality',
            description: 'The student should cite concrete evidence or real examples.',
            weightPercentage: 30,
            sortOrder: 2,
          },
          {
            name: 'Impact Discussion',
            description: 'The student should discuss benefits and trade-offs for communities and the environment.',
            weightPercentage: 20,
            sortOrder: 3,
          },
        ],
      },
      tests: successTests(201, [
        `pm.collectionVariables.set("assignmentId", json.data.id);`,
      ]),
    }),
    requestItem({
      name: 'Get Created Assignment',
      method: 'GET',
      path: '/assignments/{{assignmentId}}',
      tests: successTests(200, [
        `pm.test("Assignment includes rubric array", function () {`,
        `  pm.expect(json.data.rubricCriteria).to.be.an("array");`,
        `});`,
      ]),
    }),
    requestItem({
      name: 'Update Assignment Metadata',
      method: 'PATCH',
      path: '/assignments/{{assignmentId}}',
      body: {
        title: '{{assignmentTitle}} Updated',
        description:
          'Updated assignment description from Postman. Cover renewable energy types, benefits, trade-offs, and supporting evidence.',
        totalMarks: 100,
        allowResubmission: false,
      },
      tests: successTests(200, [
        `pm.test("Assignment title was updated", function () {`,
        `  pm.expect(json.data.title).to.include("Updated");`,
        `});`,
      ]),
    }),
    requestItem({
      name: 'List Rubric',
      method: 'GET',
      path: '/assignments/{{assignmentId}}/rubric',
      tests: successTests(200, [
        `const criteria = json.data;`,
        `pm.test("Rubric has criteria", function () {`,
        `  pm.expect(criteria.length).to.be.at.least(1);`,
        `});`,
        `if (criteria[0]) pm.collectionVariables.set("criterionId", criteria[0].id);`,
        `if (criteria[1]) pm.collectionVariables.set("criterionTwoId", criteria[1].id);`,
      ]),
    }),
    requestItem({
      name: 'Reduce First Criterion Weight',
      method: 'PATCH',
      path: '/assignments/{{assignmentId}}/rubric/{{criterionId}}',
      body: {
        weightPercentage: 40,
      },
      tests: successTests(200, [
        `pm.test("Criterion weight changed", function () {`,
        `  pm.expect(Number(json.data.weightPercentage)).to.eql(40);`,
        `});`,
      ]),
    }),
    requestItem({
      name: 'Add New Criterion',
      method: 'POST',
      path: '/assignments/{{assignmentId}}/rubric',
      body: {
        name: 'Evidence and Citation',
        description: 'The student should explicitly cite credible evidence or examples.',
        weightPercentage: 10,
        sortOrder: 4,
      },
      tests: successTests(201, [
        `pm.collectionVariables.set("addedCriterionId", json.data.id);`,
      ]),
    }),
    requestItem({
      name: 'Delete Added Criterion',
      method: 'DELETE',
      path: '/assignments/{{assignmentId}}/rubric/{{addedCriterionId}}',
      tests: successTests(200),
    }),
    requestItem({
      name: 'Replace Entire Rubric',
      method: 'PUT',
      path: '/assignments/{{assignmentId}}/rubric',
      body: {
        rubricCriteria: [
          {
            name: 'Topic Coverage',
            description: 'The student must cover multiple renewable energy sources with clear explanations.',
            weightPercentage: 40,
            sortOrder: 1,
          },
          {
            name: 'Evidence Quality',
            description: 'The student should cite specific evidence, examples, or case studies.',
            weightPercentage: 35,
            sortOrder: 2,
          },
          {
            name: 'Impact and Trade-offs',
            description: 'The student should explain benefits, trade-offs, and social impact.',
            weightPercentage: 25,
            sortOrder: 3,
          },
        ],
      },
      tests: successTests(200, [
        `pm.test("Rubric was replaced", function () {`,
        `  pm.expect(json.data).to.be.an("array");`,
        `  pm.expect(json.data.length).to.eql(3);`,
        `});`,
        `if (json.data[0]) pm.collectionVariables.set("criterionId", json.data[0].id);`,
      ]),
    }),
    requestItem({
      name: 'Publish Assignment',
      method: 'PATCH',
      path: '/assignments/{{assignmentId}}/status',
      body: {
        status: 'published',
      },
      tests: successTests(200, [
        `pm.test("Assignment is published", function () {`,
        `  pm.expect(json.data.status).to.eql("published");`,
        `});`,
      ]),
    }),
    requestItem({
      name: 'Extend Assignment Deadline',
      method: 'PATCH',
      path: '/assignments/{{assignmentId}}/deadline',
      body: {
        deadline: '{{assignmentExtendedDeadlineIso}}',
      },
      tests: successTests(200, [
        `pm.test("Deadline is returned", function () {`,
        `  pm.expect(json.data.deadline).to.be.a("string");`,
        `});`,
      ]),
    }),
    requestItem({
      name: 'List Attachments',
      method: 'GET',
      path: '/assignments/{{assignmentId}}/attachments',
      tests: successTests(200, [
        `pm.test("Attachments list is an array", function () {`,
        `  pm.expect(json.data).to.be.an("array");`,
        `});`,
      ]),
    }),
    requestItem({
      name: 'Create Attachment Upload URL',
      method: 'POST',
      path: '/assignments/{{assignmentId}}/attachments/upload-url',
      prerequest: [
        `pm.collectionVariables.set("attachmentFileName", "postman_notes_" + Date.now() + ".pdf");`,
      ],
      body: {
        fileName: '{{attachmentFileName}}',
        mimeType: 'application/pdf',
        fileSizeBytes: 2048,
      },
      tests: successTests(201, [
        `pm.collectionVariables.set("attachmentId", json.data.attachmentId);`,
        `pm.collectionVariables.set("uploadStorageKey", json.data.storageKey);`,
        `pm.collectionVariables.set("uploadUrl", json.data.uploadUrl);`,
      ]),
    }),
    requestItem({
      name: 'Confirm Attachment Upload',
      method: 'POST',
      path: '/assignments/{{assignmentId}}/attachments/{{attachmentId}}/confirm',
      description:
        'This local backend currently accepts the confirmation without verifying the object exists in S3, so it can be used for API testing without uploading bytes.',
      body: {
        fileName: '{{attachmentFileName}}',
        storageKey: '{{uploadStorageKey}}',
        mimeType: 'application/pdf',
        fileSizeBytes: 2048,
      },
      tests: successTests(201, [
        `pm.test("Attachment record was created", function () {`,
        `  pm.expect(json.data.id).to.eql(pm.collectionVariables.get("attachmentId"));`,
        `});`,
      ]),
    }),
    requestItem({
      name: 'Get Attachment Download URL',
      method: 'GET',
      path: '/assignments/{{assignmentId}}/attachments/{{attachmentId}}/download-url',
      tests: successTests(200, [
        `pm.test("Download URL is returned", function () {`,
        `  pm.expect(json.data.downloadUrl).to.be.a("string");`,
        `});`,
      ]),
    }),
    requestItem({
      name: 'Delete Attachment',
      method: 'DELETE',
      path: '/assignments/{{assignmentId}}/attachments/{{attachmentId}}',
      tests: successTests(200),
    }),
    requestItem({
      name: 'Delete Assignment',
      method: 'DELETE',
      path: '/assignments/{{assignmentId}}',
      tests: successTests(200, [
        `pm.collectionVariables.unset("assignmentId");`,
        `pm.collectionVariables.unset("attachmentId");`,
        `pm.collectionVariables.unset("criterionId");`,
      ]),
    }),
  ],
);

const collection = {
  info: {
    _postman_id: crypto.randomUUID(),
    name: 'VideoEval Local API',
    description:
      'Generated Postman collection for the locally running VideoEval backend. The collection stores bearer tokens and common entity IDs in collection variables as requests succeed.',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  auth: {
    type: 'bearer',
    bearer: [
      {
        key: 'token',
        value: '{{accessToken}}',
        type: 'string',
      },
    ],
  },
  variable: [
    { key: 'apiPrefix', value: '/api/v1' },
    { key: 'accessToken', value: '' },
    { key: 'currentRole', value: '' },
    { key: 'currentUserId', value: '' },
    { key: 'currentUserEmail', value: '' },
    { key: 'institutionId', value: '' },
    { key: 'createdInstitutionId', value: '' },
    { key: 'classroomId', value: '' },
    { key: 'classroomJoinCode', value: '' },
    { key: 'createdClassroomId', value: '' },
    { key: 'createdClassroomJoinCode', value: '' },
    { key: 'assignmentId', value: '' },
    { key: 'seededAssignmentId', value: '' },
    { key: 'criterionId', value: '' },
    { key: 'criterionTwoId', value: '' },
    { key: 'addedCriterionId', value: '' },
    { key: 'attachmentId', value: '' },
    { key: 'uploadStorageKey', value: '' },
    { key: 'uploadUrl', value: '' },
    { key: 'invitationId', value: '' },
    { key: 'invitedStudentEmail', value: '' },
    { key: 'managedUserId', value: '' },
    { key: 'managedUserEmail', value: '' },
    { key: 'teacherUserId', value: '' },
    { key: 'studentUserId', value: '' },
    { key: 'coordinatorUserId', value: '' },
    { key: 'adminUserId', value: '' },
    { key: 'superAdminUserId', value: '' },
    { key: 'assignmentDeadlineIso', value: '' },
    { key: 'assignmentExtendedDeadlineIso', value: '' },
    { key: 'attachmentFileName', value: '' },
  ],
  item: [
    authFolder,
    institutionsFolder,
    usersFolder,
    classroomsFolder,
    invitationsFolder,
    assignmentsFolder,
  ],
};

const environment = {
  id: crypto.randomUUID(),
  name: 'VideoEval Local',
  values: [
    { key: 'baseUrl', value: 'http://localhost:3000', enabled: true, type: 'default' },
    { key: 'superAdminEmail', value: 'superadmin@videoeval.dev', enabled: true, type: 'default' },
    { key: 'superAdminPassword', value: 'VideoEval@SuperAdmin1', enabled: true, type: 'secret' },
    { key: 'adminEmail', value: 'admin@demoschool.edu', enabled: true, type: 'default' },
    { key: 'adminPassword', value: 'VideoEval@Admin1', enabled: true, type: 'secret' },
    { key: 'coordinatorEmail', value: 'teacher.coord@demoschool.edu', enabled: true, type: 'default' },
    { key: 'coordinatorPassword', value: 'VideoEval@Teacher1', enabled: true, type: 'secret' },
    { key: 'teacherEmail', value: 'teacher.math@demoschool.edu', enabled: true, type: 'default' },
    { key: 'teacherPassword', value: 'VideoEval@Teacher1', enabled: true, type: 'secret' },
    { key: 'studentEmail', value: 'student1@demoschool.edu', enabled: true, type: 'default' },
    { key: 'studentPassword', value: 'VideoEval@Student1', enabled: true, type: 'secret' },
    {
      key: 'inviteToken',
      value: '',
      enabled: true,
      type: 'default',
    },
  ],
  _postman_variable_scope: 'environment',
  _postman_exported_at: new Date().toISOString(),
  _postman_exported_using: 'Codex generator',
};

const readme = `# Postman Artifacts

Files:
- VideoEval_Local.postman_collection.json
- VideoEval_Local.postman_environment.json

Usage:
1. Import both files into Postman.
2. Select the \`VideoEval Local\` environment.
3. Keep Postman cookies enabled for the refresh/logout requests.
4. Run folders in order when they depend on variables created by earlier requests.

Notes:
- The collection stores bearer tokens and generated IDs in collection variables.
- \`inviteToken\` is manual because invitation tokens are not exposed by the API. Paste a real token into the environment before running the manual invitation requests.
- \`forgot-password\`, \`reset-password\`, and \`google login\` are intentionally expected to return HTTP 400 in the current backend implementation.
`;

await mkdir(postmanDir, { recursive: true });

await writeFile(
  path.join(postmanDir, 'VideoEval_Local.postman_collection.json'),
  JSON.stringify(collection, null, 2),
  'utf8',
);

await writeFile(
  path.join(postmanDir, 'VideoEval_Local.postman_environment.json'),
  JSON.stringify(environment, null, 2),
  'utf8',
);

await writeFile(path.join(postmanDir, 'README.md'), readme, 'utf8');

console.log('Generated Postman collection and environment in', postmanDir);

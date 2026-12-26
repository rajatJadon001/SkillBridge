// Fills the database with fake data for testing.
// Run with: npm run seed
// Safe to run again: it removes the old fake data first.
// All fake accounts use the password below.
const bcrypt = require('bcrypt');
const db = require('./src/db');

const PASSWORD = 'Password123';
const DOMAIN = '@seed.test';

const businesses = [
  ['Sharma Bakery', 'Priya Sharma', 'bakery'],
  ['GreenLeaf Organics', 'Rohit Verma', 'greenleaf'],
  ['Urban Fit Gym', 'Neha Kapoor', 'urbanfit'],
  ['Pixel Print Studio', 'Amit Singh', 'pixelprint'],
  ['City Care Clinic', 'Dr. Meera Nair', 'citycare'],
];

const students = [
  ['Aarav Gupta', 'aarav'],
  ['Diya Mehta', 'diya'],
  ['Kabir Joshi', 'kabir'],
  ['Ananya Rao', 'ananya'],
  ['Vihaan Malhotra', 'vihaan'],
  ['Ishita Bansal', 'ishita'],
  ['Rahul Yadav', 'rahul'],
  ['Sneha Iyer', 'sneha'],
];

// business index, title, description, skills, budget, days, location, remote, status
const projects = [
  [
    0,
    'Design a logo and menu card',
    'We are a neighbourhood bakery and want a fresh logo and a one-page menu card for our shop. We will share our story, photos and price list.',
    'Figma, Branding, Illustrator',
    6000,
    10,
    'Greater Noida',
    1,
    'open',
  ],
  [
    0,
    'Set up Instagram page and 10 posts',
    'Create our Instagram profile and design 10 festive posts with captions. You will get product photos from us.',
    'Social Media, Canva, Copywriting',
    4000,
    14,
    'Greater Noida',
    1,
    'open',
  ],
  [
    1,
    'Build a simple online store',
    'We sell organic groceries and need a basic website where customers can see products and send an order on WhatsApp.',
    'React, Node.js, MySQL',
    15000,
    30,
    'Noida',
    1,
    'open',
  ],
  [
    1,
    'Product photography for 25 items',
    'Take clean, well-lit photos of 25 grocery products at our store. Basic editing is included in the work.',
    'Photography, Lightroom',
    5000,
    5,
    'Noida',
    0,
    'open',
  ],
  [
    1,
    'Customer survey and report',
    'Run a short survey with 50 local customers and prepare a simple report with charts about what they want us to stock.',
    'Excel, Research, Data Analysis',
    3500,
    12,
    'Noida',
    0,
    'closed',
  ],
  [
    2,
    'Member tracking spreadsheet',
    'Replace our paper register with a spreadsheet that tracks members, plan dates and payments, with reminders for renewals.',
    'Excel, Google Sheets',
    3000,
    7,
    'Delhi',
    1,
    'open',
  ],
  [
    2,
    'Create a 4-week workout video series',
    'Plan and edit four short videos for beginners that we can post on YouTube. Our trainers will be filmed at the gym.',
    'Video Editing, Premiere Pro',
    8000,
    21,
    'Delhi',
    0,
    'open',
  ],
  [
    2,
    'Redesign our membership poster',
    'Update our poster for the new year offers. Print-ready file needed in A3 size.',
    'Photoshop, Graphic Design',
    2000,
    3,
    'Delhi',
    1,
    'completed',
  ],
  [
    3,
    'Write 8 blog articles about printing',
    'We need clear, friendly articles for customers about paper types, binding and printing tips. About 600 words each.',
    'Content Writing, SEO',
    7000,
    28,
    'Ghaziabad',
    1,
    'open',
  ],
  [
    3,
    'Fix our company website on mobile',
    'Our website looks broken on phones. We need the layout fixed and the contact form checked.',
    'HTML, CSS, JavaScript',
    5500,
    9,
    'Ghaziabad',
    1,
    'open',
  ],
  [
    3,
    'Business card templates',
    'Design 5 modern business card templates our customers can choose from. Source files needed.',
    'Illustrator, Typography',
    4500,
    8,
    'Ghaziabad',
    1,
    'open',
  ],
  [
    4,
    'Appointment booking web page',
    'Patients should be able to request an appointment from a simple page. We need the page and an email notification to the front desk.',
    'React, Node.js, Express',
    12000,
    25,
    'Greater Noida',
    1,
    'open',
  ],
  [
    4,
    'Health tips posters for the waiting room',
    'Design 6 easy to read posters about hand washing, hydration and sleep. Medical text will be provided and checked by our doctors.',
    'Graphic Design, Canva',
    3000,
    7,
    'Greater Noida',
    0,
    'open',
  ],
  [
    4,
    'Digitise 200 patient forms',
    'Type the information from 200 paper forms into a spreadsheet. Careful work and privacy are very important.',
    'Data Entry, Excel',
    2500,
    15,
    'Greater Noida',
    0,
    'open',
  ],
];

// project index, student index, status
const applications = [
  [0, 0, 'pending'],
  [0, 1, 'accepted'],
  [0, 5, 'rejected'],
  [1, 1, 'pending'],
  [1, 3, 'pending'],
  [2, 0, 'pending'],
  [2, 2, 'pending'],
  [2, 4, 'accepted'],
  [2, 6, 'pending'],
  [3, 5, 'pending'],
  [4, 3, 'accepted'],
  [4, 7, 'rejected'],
  [5, 2, 'pending'],
  [5, 7, 'pending'],
  [6, 4, 'pending'],
  [7, 1, 'accepted'],
  [8, 3, 'pending'],
  [8, 6, 'pending'],
  [9, 0, 'pending'],
  [9, 2, 'accepted'],
  [11, 0, 'pending'],
  [11, 4, 'pending'],
  [12, 1, 'pending'],
];

const messages = [
  'I have done similar work for a college event and can share my portfolio. I can start this week and finish on time.',
  'This matches my skills well. I enjoy this kind of work and would be happy to send samples before we begin.',
  'I am a final year student with free time in the evenings. I will keep you updated every two days.',
  'I worked on a small project like this last semester. I am careful with details and good at following feedback.',
];

async function main() {
  const hash = await bcrypt.hash(PASSWORD, 12);

  // Removes old fake users. Their projects and applications are deleted too.
  await db.execute('DELETE FROM users WHERE email LIKE ?', [
    '%' + DOMAIN,
  ]);

  const businessIds = [];
  for (const [organization, name, slug] of businesses) {
    const [result] = await db.execute(
      `INSERT INTO users (name, email, password_hash, role, organization)
       VALUES (?, ?, ?, 'business', ?)`,
      [name, slug + DOMAIN, hash, organization],
    );
    businessIds.push(result.insertId);
  }

  const studentIds = [];
  for (const [name, slug] of students) {
    const [result] = await db.execute(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES (?, ?, ?, 'student')`,
      [name, slug + DOMAIN, hash],
    );
    studentIds.push(result.insertId);
  }

  const projectIds = [];
  for (const p of projects) {
    const [
      owner,
      title,
      description,
      skills,
      budget,
      days,
      location,
      remote,
      status,
    ] = p;
    const [result] = await db.execute(
      `INSERT INTO projects
         (business_id, title, description, skills, budget,
          duration_days, location, remote, status, created_at, deadline_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?,
               NOW() - INTERVAL ? DAY,
               DATE_ADD(NOW() - INTERVAL ? DAY, INTERVAL ? DAY))`,
      [
        businessIds[owner],
        title,
        description,
        skills,
        budget,
        days,
        location,
        remote,
        status,
        projectIds.length % 9,
        projectIds.length % 9,
        days,
      ],
    );
    projectIds.push(result.insertId);
  }

  let n = 0;
  for (const [
    projectIndex,
    studentIndex,
    status,
  ] of applications) {
    await db.execute(
      `INSERT INTO applications (project_id, student_id, message, status)
       VALUES (?, ?, ?, ?)`,
      [
        projectIds[projectIndex],
        studentIds[studentIndex],
        messages[n % messages.length],
        status,
      ],
    );
    n += 1;
  }

  console.log('Fake data added:');
  console.log(
    `  ${businesses.length} businesses, ${students.length} students`,
  );
  console.log(
    `  ${projects.length} projects, ${applications.length} applications`,
  );
  console.log('');
  console.log(
    `Password for every fake account: ${PASSWORD}`,
  );
  console.log(`  Business login: bakery${DOMAIN}`);
  console.log(`  Student login:  aarav${DOMAIN}`);
  await db.end();
}

main().catch((error) => {
  console.error('Seeding failed:', error.message);
  process.exit(1);
});

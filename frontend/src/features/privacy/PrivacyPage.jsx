import { PageHead } from '../../components/Layouts';

/**
 * Keep this true. LOCATION_KEEP_DAYS in the backend settings sets the number of
 * days, and docs/SECURITY.md has the technical version.
 */
const KEEP_DAYS = 30;

const SECTIONS = [
  ['What we keep', [
    'Your name, university email, matric or staff number and department. Your password is scrambled, so nobody can read it.',
    'For each class: whether you were present, the time, and how far you were from the class.',
    `Your exact location when you checked in, and a random ID for your phone. Both are erased after ${KEEP_DAYS} days.`,
    'If a lecturer changes your attendance: who changed it, when and why.',
  ]],
  ['When we use your location', [
    'Only when you check in. GeoTend does not follow you before, during or after class.',
    'It is used to check that you are in class and that the location is real. Part of that is comparing it with your last check-in.',
    'Lecturers’ locations are used only to place the class on the map.',
  ]],
  ['Who can see it', [
    'Your own lecturers see your name, matric number, department, attendance and distance from the class. They do not see your exact location.',
    'GeoTend admins can see all of it except your password.',
    'Other students cannot see any of it.',
    'Lecturers can download attendance for their own courses. GeoTend cannot erase files they have downloaded.',
  ]],
  ['Companies that help run GeoTend', [
    'Render runs the site and Neon stores the database, both on servers in Germany. Brevo sends the emails with your codes. They may record internet addresses to keep their services safe.',
    'Lecturers’ maps and address searches come from OpenStreetMap. Nothing about students is sent there.',
    'We do not sell your information or show adverts.',
  ]],
  ['On your phone', [
    'GeoTend keeps you signed in and saves pages you opened, so you can read them offline. Logging out removes both.',
    'The random phone ID stays after you log out, because one phone can check in only one student per class.',
  ]],
  ['Your choices', [
    'You can refuse to share your location. You will not be able to check in yourself, but your lecturer can mark you present.',
    'You can ask to see, correct or delete your information. Tell your lecturer, who can pass it on to the GeoTend admin.',
    'Your account and attendance results are kept until an admin deletes them.',
  ]],
];

export default function PrivacyPage() {
  return (
    <div className="narrow wide-text">
      <PageHead title="Your privacy" text="What GeoTend keeps about you, and why." back="/" />
      {SECTIONS.map(([title, points]) => (
        <section className="card" key={title}>
          <h2>{title}</h2>
          <ul className="points">{points.map((point) => <li key={point}>{point}</li>)}</ul>
        </section>
      ))}
    </div>
  );
}

import { ClipboardList, Download } from 'lucide-react';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Field } from '../../components/Fields';
import { Card, PageHead, Row } from '../../components/Layouts';
import { Button, ErrorText, Loaded } from '../../components/Status';
import { exportCourseReport, getCourseReport } from '../../lib/api';
import { useAction } from '../../lib/useAction';
import { useLoad } from '../../lib/useLoad';

const plural = (count, word, many = `${word}s`) => `${count} ${count === 1 ? word : many}`;

/** Every student's attendance across all the classes of one course. */
export default function CourseReport() {
  const { id } = useParams();
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [required, setRequired] = useState('75');
  const [onlyBelow, setOnlyBelow] = useState(false);
  const report = useLoad(['course-report', id, start, end], () => getCourseReport(id, { start, end }));
  const save = useAction(() => exportCourseReport(id, { start, end, required: Number(required) }, `${report.data.course_code}-attendance.csv`));

  const { students = [], classes = 0, course_code: code } = report.data ?? {};
  // Not worked out from the rounded percentage: 74.96% is still below 75%.
  const isBelow = (row) => row.attended * 100 < Number(required) * row.held;
  const below = students.filter(isBelow);
  const shown = onlyBelow ? below : students;

  return (
    <>
      <PageHead title="Attendance report" text={code && `${code} · ${plural(classes, 'class', 'classes')} held`} back={`/teacher/course/${id}`}>
        <Button icon={Download} busy={save.busy} disabled={save.busy || !classes} onClick={save.run}>Download for Excel</Button>
      </PageHead>
      <ErrorText>{save.error}</ErrorText>
      <Card>
        <div className="form">
          <div className="pair">
            <Field label="From (optional)" type="date" max={end || undefined} value={start} onChange={(e) => setStart(e.target.value)} />
            <Field label="To (optional)" type="date" min={start || undefined} value={end} onChange={(e) => setEnd(e.target.value)} />
            <Field label="Attendance needed (%)" type="number" min="0" max="100" value={required} onChange={(e) => setRequired(e.target.value)} />
          </div>
          <small>Choose dates to cover one semester. Open sessions, and sessions where nobody was present, are not counted.</small>
        </div>
      </Card>
      <Card title="Students" icon={ClipboardList}>
        <Loaded result={{ ...report, data: report.data && students }} empty="No students are enrolled in this course.">
          {classes === 0 ? <p className="muted center pad">No finished classes to report yet.</p> : (
            <>
              <div className="chips">
                <button type="button" className="chip" aria-pressed={!onlyBelow} onClick={() => setOnlyBelow(false)}>All <span>{students.length}</span></button>
                <button type="button" className="chip" aria-pressed={onlyBelow} onClick={() => setOnlyBelow(true)}>Below {required || 0}% <span>{below.length}</span></button>
              </div>
              <div className="list">
                {shown.length === 0 && <p className="muted center pad">Nobody is below {required || 0}%.</p>}
                {shown.map((row) => (
                  <Row
                    key={row.student_id} title={row.name}
                    detail={[
                      row.matric_or_staff_id || 'No matric number', row.department,
                      row.held < classes && `enrolled after ${plural(classes - row.held, 'class', 'classes')}`,
                    ].filter(Boolean).join(' · ')}
                  >
                    <small>{row.attended} of {row.held}</small>
                    {row.held > 0 && <span className={`badge ${isBelow(row) ? 'absent' : 'present'}`}>{row.percentage}%</span>}
                  </Row>
                ))}
              </div>
            </>
          )}
        </Loaded>
      </Card>
    </>
  );
}

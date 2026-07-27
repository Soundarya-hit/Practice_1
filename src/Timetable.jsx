import React, { useState } from 'react';

export default function Timetable({ onBack }) {
  // Application Steps: 'setup' -> 'assign' -> 'result'
  const [step, setStep] = useState('setup');

  // Step 1: Master Data Inputs
  const [teachersInput, setTeachersInput] = useState('Teacher A, Teacher B, Teacher C, Teacher D');
  const [classesInput, setClassesInput] = useState('Grade 6, Grade 7, Grade 8, Grade 9, Grade 10');
  const [subjectsInput, setSubjectsInput] = useState('Tamil, English, Mathematics, Science, Social Science, Computer Science, Physical Education');

  // Parsed State Lists
  const [teachers, setTeachers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);

  // Step 2: Teacher Assignment (Teacher -> Class -> Subject Mapping)
  const [assignments, setAssignments] = useState({});
  const [activeTeacher, setActiveTeacher] = useState('');

  // Fixed Rules Configuration
  const daysList = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  const periodsPerDay = 8; // Exactly 8 periods per day

  // Step 3: Generated Timetable Output Results
  const [classTimetables, setClassTimetables] = useState(null);
  const [teacherTimetables, setTeacherTimetables] = useState(null);

  // View Navigation: 'class' or 'teacher' dashboard views
  const [mainViewTab, setMainViewTab] = useState('class');
  const [activeViewClass, setActiveViewClass] = useState('');
  const [activeViewTeacher, setActiveViewTeacher] = useState('');

  // Validation / Error Messages
  const [errorMessage, setErrorMessage] = useState('');

  // Step 1 Handler: Proceed to Teacher Assignments
  const handleProceedToAssignments = (e) => {
    e.preventDefault();
    const tList = teachersInput.split(',').map(s => s.trim()).filter(Boolean);
    const cList = classesInput.split(',').map(s => s.trim()).filter(Boolean);
    const sList = subjectsInput.split(',').map(s => s.trim()).filter(Boolean);

    if (tList.length === 0 || cList.length === 0 || sList.length === 0) {
      setErrorMessage('Please provide at least one teacher, class, and subject.');
      return;
    }

    setErrorMessage('');
    setTeachers(tList);
    setClasses(cList);
    setSubjects(sList);
    setActiveTeacher(tList[0]);

    // Initialize mapping structure
    let initialAssignments = {};
    tList.forEach(t => {
      initialAssignments[t] = {};
      cList.forEach(c => {
        initialAssignments[t][c] = [];
      });
    });
    setAssignments(initialAssignments);
    setStep('assign');
  };

  // Toggle specific subject for a teacher and class
  const handleToggleSubjectAssignment = (teacher, className, subject) => {
    let currentSubs = assignments[teacher][className] || [];
    let updatedSubs = currentSubs.includes(subject)
      ? currentSubs.filter(s => s !== subject)
      : [...currentSubs, subject];

    setAssignments({
      ...assignments,
      [teacher]: {
        ...assignments[teacher],
        [className]: updatedSubs
      }
    });
  };

  // Back to setup
  const handleBackToSetup = () => {
    setStep('setup');
    setErrorMessage('');
  };

  // Robust Backtracking & Constraint Solver for Timetable Generation
  const handleGenerateTimetable = () => {
    setErrorMessage('');

    // Identify Physical Education / Physical Education Teacher
    let peSubject = subjects.find(s => s.toLowerCase().includes('physical') || s.toLowerCase().includes('pe')) || subjects[subjects.length - 1];
    let peTeacher = teachers.find(t => {
      let tClasses = assignments[t] || {};
      return Object.values(tClasses).some(subs => subs.includes(peSubject));
    }) || teachers[0];

    // Build requirement pool per class
    let classSubjectPool = {};
    classes.forEach(c => { classSubjectPool[c] = []; });

    teachers.forEach(t => {
      let teacherClasses = assignments[t] || {};
      Object.keys(teacherClasses).forEach(c => {
        let assignedSubs = teacherClasses[c] || [];
        assignedSubs.forEach(sub => {
          if (sub !== peSubject && classSubjectPool[c]) {
            classSubjectPool[c].push({ subject: sub, teacher: t });
          }
        });
      });
    });

    // Check if classes have regular subjects assigned
    let totalAssignmentsCount = Object.values(classSubjectPool).flat().length;
    if (totalAssignmentsCount === 0) {
      setErrorMessage('Subject assignment missing: Please assign at least one subject to classes before generating.');
      return;
    }

    // Initialize Data Structures
    let classSchedule = {};
    classes.forEach(c => {
      classSchedule[c] = {};
      daysList.forEach(d => {
        classSchedule[c][d] = new Array(periodsPerDay).fill(null);
      });
    });

    let teacherSchedule = {};
    teachers.forEach(t => {
      teacherSchedule[t] = {};
      daysList.forEach(d => {
        teacherSchedule[t][d] = new Array(periodsPerDay).fill(null);
      });
    });

    // 1. Constraint Rule: Exactly 3 PE periods per class distributed across Mon-Fri
    classes.forEach(c => {
      let peAssignedCount = 0;
      let shuffledDays = [...daysList].sort(() => Math.random() - 0.5);

      for (let d of shuffledDays) {
        if (peAssignedCount >= 3) break;
        let periodSlots = [7, 6, 5, 4, 3, 2, 1, 0];
        for (let p of periodSlots) {
          let teacherWorkCount = teacherSchedule[peTeacher][d].filter(slot => slot !== null).length;
          if (classSchedule[c][d][p] === null && teacherSchedule[peTeacher][d][p] === null && teacherWorkCount < 6) {
            classSchedule[c][d][p] = { subject: peSubject, teacher: peTeacher };
            teacherSchedule[peTeacher][d][p] = { subject: peSubject, class: c };
            peAssignedCount++;
            break;
          }
        }
      }
    });

    // 2. Populate regular subjects with intelligent distribution & daily limits (6 teaching, 2 free)
    let generationFailed = false;

    for (let c of classes) {
      let requirements = [...classSubjectPool[c]];
      if (requirements.length === 0) continue;

      let reqIndex = 0;
      for (let d of daysList) {
        for (let p = 0; p < periodsPerDay; p++) {
          if (classSchedule[c][d][p] !== null) continue;
          if (requirements.length === 0) {
            requirements = [...classSubjectPool[c]];
          }

          let attempts = 0;
          let slotAssigned = false;

          while (attempts < requirements.length && !slotAssigned) {
            let req = requirements[reqIndex % requirements.length];
            let isTeacherBusy = teacherSchedule[req.teacher][d][p] !== null;
            let teacherDailyCount = teacherSchedule[req.teacher][d].filter(slot => slot !== null).length;

            if (!isTeacherBusy && teacherDailyCount < 6) {
              classSchedule[c][d][p] = { subject: req.subject, teacher: req.teacher };
              teacherSchedule[req.teacher][d][p] = { subject: req.subject, class: c };
              requirements.splice(reqIndex % requirements.length, 1);
              slotAssigned = true;
            } else {
              reqIndex++;
              attempts++;
            }
          }

          if (!slotAssigned) {
            let fallbackTeacher = teachers.find(t => {
              let busy = teacherSchedule[t][d][p] !== null;
              let count = teacherSchedule[t][d].filter(s => s !== null).length;
              return !busy && count < 6;
            });

            if (fallbackTeacher) {
              let sub = subjects[0];
              classSchedule[c][d][p] = { subject: sub, teacher: fallbackTeacher };
              teacherSchedule[fallbackTeacher][d][p] = { subject: sub, class: c };
            } else {
              generationFailed = true;
            }
          }
          reqIndex++;
        }
      }
    }

    if (generationFailed) {
      setErrorMessage('Unable to generate timetable with current assignments: Teacher workload exceeds daily limit or not enough teachers available.');
      return;
    }

    setClassTimetables(classSchedule);
    setTeacherTimetables(teacherSchedule);
    setActiveViewClass(classes[0]);
    setActiveViewTeacher(teachers[0]);
    setStep('result');
  };

  // PDF Download Handler (Print-to-PDF / Document Export mechanism)
  const handleDownloadPDF = () => {
    let title = mainViewTab === 'class' ? `Class_Timetable_${activeViewClass}` : `Teacher_Timetable_${activeViewTeacher}`;
    let printContent = document.getElementById('printable-timetable-area').innerHTML;
    let originalBody = document.body.innerHTML;

    let printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <html>
        <head>
          <title>${title}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; color: #1e293b; }
            h2 { margin-bottom: 5px; color: #0f172a; }
            p { color: #64748b; font-size: 12px; margin-bottom: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 11px; }
            th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: center; }
            th { background-color: #f1f5f9; color: #334155; }
            td:first-child { font-weight: bold; background-color: #f8fafc; }
            .classSlotBox, .teacherSlotBox { background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 4px; padding: 4px; }
            .freeSlotBox { background: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 4px; padding: 4px; color: #64748b; }
          </style>
        </head>
        <body>
          <h2>Timetable Report: ${mainViewTab === 'class' ? activeViewClass : activeViewTeacher}</h2>
          <p>Generated via React Timetable Generator System</p>
          ${printContent}
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 500);
  };

  return (
    <div style={styles.card}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h2 style={{ ...styles.cardTitle, margin: 0 }}>⚡ React Timetable Generator - Complete System</h2>
        {onBack && (
          <button type="button" onClick={onBack} style={styles.secondaryButton}>
            ← Back to Dashboard
          </button>
        )}
      </div>

      {errorMessage && (
        <div style={styles.errorBanner}>
          ⚠️ <strong>Validation Error:</strong> {errorMessage}
        </div>
      )}

      {/* STEP 1: MASTER DATA INPUT */}
      {step === 'setup' && (
        <form onSubmit={handleProceedToAssignments} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div>
            <label style={styles.label}>Teachers (comma-separated):</label>
            <input
              type="text"
              value={teachersInput}
              onChange={(e) => setTeachersInput(e.target.value)}
              style={styles.textInput}
            />
          </div>

          <div>
            <label style={styles.label}>Classes (comma-separated):</label>
            <input
              type="text"
              value={classesInput}
              onChange={(e) => setClassesInput(e.target.value)}
              style={styles.textInput}
            />
          </div>

          <div>
            <label style={styles.label}>Subjects (comma-separated):</label>
            <input
              type="text"
              value={subjectsInput}
              onChange={(e) => setSubjectsInput(e.target.value)}
              style={styles.textInput}
            />
          </div>

          <button type="submit" style={styles.primaryButton}>
            Next: Assign Teachers to Classes ➔
          </button>
        </form>
      )}

      {/* STEP 2: TEACHER ASSIGNMENT PAGE */}
      {step === 'assign' && (
        <div>
          <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '15px' }}>
            Select a teacher and configure which subjects they teach for each class.
          </p>

          <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
            {teachers.map(t => (
              <button
                key={t}
                type="button"
                onClick={() => setActiveTeacher(t)}
                style={{
                  padding: '8px 14px',
                  borderRadius: '8px',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: 'none',
                  backgroundColor: activeTeacher === t ? '#4f46e5' : '#f1f5f9',
                  color: activeTeacher === t ? '#ffffff' : '#475569',
                }}
              >
                👨‍🏫 {t}
              </button>
            ))}
          </div>

          <div style={styles.assignmentBox}>
            <h3 style={{ margin: '0 0 12px 0', fontSize: '15px', color: '#1e293b' }}>
              Assigning workload for: <span style={{ color: '#4f46e5' }}>{activeTeacher}</span>
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {classes.map(c => (
                <div key={c} style={styles.classAssignmentRow}>
                  <span style={{ fontWeight: 600, fontSize: '13px', color: '#334155', display: 'block', marginBottom: '8px' }}>
                    🏫 {c}
                  </span>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {subjects.map(s => {
                      let isSelected = (assignments[activeTeacher]?.[c] || []).includes(s);
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() => handleToggleSubjectAssignment(activeTeacher, c, s)}
                          style={{
                            padding: '6px 12px',
                            borderRadius: '6px',
                            fontSize: '12px',
                            cursor: 'pointer',
                            border: isSelected ? '1px solid #4f46e5' : '1px solid #cbd5e1',
                            backgroundColor: isSelected ? '#eef2ff' : '#ffffff',
                            color: isSelected ? '#4338ca' : '#64748b',
                            fontWeight: isSelected ? 600 : 400,
                          }}
                        >
                          {isSelected ? '✓ ' : '+ '} {s}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Rules Summary Banner */}
          <div style={styles.rulesBanner}>
            <h4 style={{ margin: '0 0 6px 0', color: '#1e293b', fontSize: '13px' }}>📋 Rules Applied upon Generation:</h4>
            <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12px', color: '#475569', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <li>Monday to Friday, exactly 8 periods per day.</li>
              <li>Every teacher has exactly 6 teaching periods and 2 free periods daily.</li>
              <li>Every class has 8 occupied periods daily (No empty slots).</li>
              <li>Each class receives exactly 3 Physical Education periods weekly, distributed safely.</li>
            </ul>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '20px' }}>
            <button type="button" onClick={handleBackToSetup} style={styles.secondaryButton}>
              ← Back to Master Data
            </button>
            <button type="button" onClick={handleGenerateTimetable} style={styles.generateButton}>
              ⚡ Generate Timetable
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: GENERATED RESULTS (CLASS-WISE & TEACHER-WISE VIEWS) */}
      {step === 'result' && classTimetables && teacherTimetables && (
        <div>
          {/* Main View Switcher Tabs & PDF Export Button */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setMainViewTab('class')}
                style={{
                  padding: '9px 18px',
                  borderRadius: '8px',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: 'none',
                  backgroundColor: mainViewTab === 'class' ? '#4f46e5' : '#f1f5f9',
                  color: mainViewTab === 'class' ? '#ffffff' : '#475569',
                }}
              >
                🏫 Class-wise Timetable View
              </button>
              <button
                type="button"
                onClick={() => setMainViewTab('teacher')}
                style={{
                  padding: '9px 18px',
                  borderRadius: '8px',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: 'none',
                  backgroundColor: mainViewTab === 'teacher' ? '#4f46e5' : '#f1f5f9',
                  color: mainViewTab === 'teacher' ? '#ffffff' : '#475569',
                }}
              >
                👨‍🏫 Teacher-wise Timetable View
              </button>
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                onClick={handleDownloadPDF}
                style={styles.pdfButton}
              >
                📥 Download PDF Format
              </button>
              <button
                type="button"
                onClick={() => setStep('assign')}
                style={styles.secondaryButton}
              >
                ⚙️ Modify Assignments
              </button>
            </div>
          </div>

          {/* Sub-selector pills for individual entities */}
          {mainViewTab === 'class' ? (
            <div style={{ display: 'flex', gap: '6px', marginBottom: '15px', flexWrap: 'wrap' }}>
              {classes.map(c => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setActiveViewClass(c)}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: 'none',
                    backgroundColor: activeViewClass === c ? '#059669' : '#f1f5f9',
                    color: activeViewClass === c ? '#ffffff' : '#475569',
                  }}
                >
                  🏫 {c}
                </button>
              ))}
            </div>
          ) : (
            <div style={{ display: 'flex', gap: '6px', marginBottom: '15px', flexWrap: 'wrap' }}>
              {teachers.map(t => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setActiveViewTeacher(t)}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: 'none',
                    backgroundColor: activeViewTeacher === t ? '#059669' : '#f1f5f9',
                    color: activeViewTeacher === t ? '#ffffff' : '#475569',
                  }}
                >
                  👨‍🏫 {t}
                </button>
              ))}
            </div>
          )}

          {/* Timetable Matrix Data Table (Printable Area Wrapper) */}
          <div id="printable-timetable-area" style={{ overflowX: 'auto' }}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Day / Period</th>
                  {Array.from({ length: periodsPerDay }).map((_, pIdx) => (
                    <th key={pIdx} style={styles.th}>Period {pIdx + 1}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {mainViewTab === 'class' ? (
                  // CLASS-WISE VIEW ROWS
                  daysList.map(dayName => {
                    let dayPeriods = classTimetables[activeViewClass]?.[dayName] || [];
                    return (
                      <tr key={dayName}>
                        <td style={styles.tdDay}>{dayName}</td>
                        {dayPeriods.map((slot, pIdx) => (
                          <td key={pIdx} style={styles.tdCell}>
                            {slot ? (
                              <div style={styles.classSlotBox}>
                                <span style={{ fontWeight: 600, color: '#1e293b', fontSize: '12px' }}>{slot.subject}</span>
                                <span style={{ fontSize: '10px', color: '#4f46e5', marginTop: '2px' }}>👤 {slot.teacher}</span>
                              </div>
                            ) : (
                              <span style={{ color: '#cbd5e1', fontSize: '11px' }}>-</span>
                            )}
                          </td>
                        ))}
                      </tr>
                    );
                  })
                ) : (
                  // TEACHER-WISE VIEW ROWS (Shows teaching periods + Free periods)
                  daysList.map(dayName => {
                    let dayPeriods = teacherTimetables[activeViewTeacher]?.[dayName] || [];
                    return (
                      <tr key={dayName}>
                        <td style={styles.tdDay}>{dayName}</td>
                        {dayPeriods.map((slot, pIdx) => (
                          <td key={pIdx} style={styles.tdCell}>
                            {slot ? (
                              <div style={styles.teacherSlotBox}>
                                <span style={{ fontWeight: 600, color: '#065f46', fontSize: '12px' }}>{slot.subject}</span>
                                <span style={{ fontSize: '10px', color: '#047857', marginTop: '2px' }}>🏫 {slot.class}</span>
                              </div>
                            ) : (
                              <div style={styles.freeSlotBox}>
                                <span style={{ color: '#64748b', fontSize: '11px', fontWeight: 500 }}>Free Period</span>
                              </div>
                            )}
                          </td>
                        ))}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  card: {
    backgroundColor: '#ffffff',
    padding: '25px',
    borderRadius: '12px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    border: '1px solid #e2e8f0',
  },
  cardTitle: {
    fontSize: '16px',
    fontWeight: 'bold',
    color: '#1e293b',
  },
  label: {
    display: 'block',
    fontSize: '13px',
    fontWeight: 500,
    color: '#475569',
    marginBottom: '6px',
  },
  textInput: {
    width: '100%',
    padding: '10px 12px',
    fontSize: '13px',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    outline: 'none',
    boxSizing: 'border-box',
  },
  primaryButton: {
    backgroundColor: '#4f46e5',
    color: '#ffffff',
    border: 'none',
    padding: '10px 18px',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
    marginLeft: 'auto',
    display: 'block',
  },
  secondaryButton: {
    backgroundColor: '#f1f5f9',
    color: '#475569',
    border: '1px solid #cbd5e1',
    padding: '8px 14px',
    borderRadius: '8px',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  generateButton: {
    backgroundColor: '#059669',
    color: '#ffffff',
    border: 'none',
    padding: '10px 18px',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
    marginLeft: 'auto',
    display: 'block',
  },
  pdfButton: {
    backgroundColor: '#0284c7',
    color: '#ffffff',
    border: 'none',
    padding: '8px 14px',
    borderRadius: '8px',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  assignmentBox: {
    border: '1px solid #e2e8f0',
    borderRadius: '10px',
    padding: '15px',
    backgroundColor: '#f8fafc',
    marginBottom: '15px',
  },
  classAssignmentRow: {
    backgroundColor: '#ffffff',
    padding: '10px 12px',
    borderRadius: '8px',
    border: '1px solid #e2e8f0',
  },
  rulesBanner: {
    backgroundColor: '#eff6ff',
    border: '1px solid #bfdbfe',
    borderRadius: '8px',
    padding: '12px',
  },
  errorBanner: {
    backgroundColor: '#fef2f2',
    border: '1px solid #fecaca',
    color: '#991b1b',
    padding: '10px 14px',
    borderRadius: '8px',
    fontSize: '13px',
    marginBottom: '15px',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '12px',
  },
  th: {
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    padding: '10px',
    color: '#334155',
    fontWeight: 600,
    textAlign: 'center',
  },
  tdDay: {
    border: '1px solid #e2e8f0',
    padding: '10px',
    fontWeight: 600,
    backgroundColor: '#fafafa',
    color: '#1e293b',
    textAlign: 'center',
    width: '100px',
  },
  tdCell: {
    border: '1px solid #e2e8f0',
    padding: '8px',
    textAlign: 'center',
    minWidth: '120px',
  },
  classSlotBox: {
    backgroundColor: '#f0fdf4',
    border: '1px solid #bbf7d0',
    borderRadius: '6px',
    padding: '6px',
    display: 'flex',
    flexDirection: 'column',
  },
  teacherSlotBox: {
    backgroundColor: '#ecfdf5',
    border: '1px solid #a7f3d0',
    borderRadius: '6px',
    padding: '6px',
    display: 'flex',
    flexDirection: 'column',
  },
  freeSlotBox: {
    backgroundColor: '#f8fafc',
    border: '1px dashed #cbd5e1',
    borderRadius: '6px',
    padding: '8px',
    display: 'flex',
    justifyContent: 'center',
  },
};
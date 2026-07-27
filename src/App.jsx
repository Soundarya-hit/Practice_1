import React, { useState } from 'react';
import Timetable from './Timetable';

export default function TeacherPlannerApp() {
  // Navigation State to switch between Planner and Timetable app
  const [activeApp, setActiveApp] = useState('planner'); // 'planner' or 'timetable'

  // Input States (Supports 1 to many classes)
  const [classesCount, setClassesCount] = useState(2);
  const [classNames, setClassNames] = useState(['Grade 9 Math', 'Grade 10 Math']);
  const [weeksCount, setWeeksCount] = useState(4);
  
  // Custom Timetable Input: Strict daily caps (1-2 hours max per day)
  const [classTimetables, setClassTimetables] = useState({
    'Grade 9 Math': { Monday: 2, Tuesday: 1, Wednesday: 2, Thursday: 1, Friday: 2 },
    'Grade 10 Math': { Monday: 1, Tuesday: 2, Wednesday: 1, Thursday: 2, Friday: 1 },
  });

  // Topics mapped per class name with priority levels
  const [classTopics, setClassTopics] = useState({
    'Grade 9 Math': [
      { name: 'Algebra Fundamentals', weight: 3 },
      { name: 'Linear Equations', weight: 2 },
      { name: 'Coordinate Geometry', weight: 1 },
    ],
    'Grade 10 Math': [
      { name: 'Quadratic Graphs', weight: 3 },
      { name: 'Trigonometry Basics', weight: 2 },
      { name: 'Statistics & Probability', weight: 1 },
    ],
  });

  const [activeTabClass, setActiveTabClass] = useState('Grade 9 Math');
  const [activeConfigTab, setActiveConfigTab] = useState('timetable'); 
  const [newTopicName, setNewTopicName] = useState('');
  const [newTopicWeight, setNewTopicWeight] = useState(2);

  // Output State
  const [schedule, setSchedule] = useState(null);

  const handleClassesCountChange = (newCount) => {
    setClassesCount(newCount);
    let updatedNames = [];
    let updatedTimetables = {};
    let updatedTopics = {};

    for (let i = 1; i <= newCount; i++) {
      let defaultName = `Class ${i}`;
      let existingName = classNames[i - 1] || defaultName;
      updatedNames.push(existingName);

      updatedTimetables[existingName] = classTimetables[existingName] || {
        Monday: 2, Tuesday: 1, Wednesday: 2, Thursday: 1, Friday: 2
      };

      updatedTopics[existingName] = classTopics[existingName] || [
        { name: `Topic 1 for ${existingName}`, weight: 2 }
      ];
    }

    setClassNames(updatedNames);
    if (!updatedNames.includes(activeTabClass)) {
      setActiveTabClass(updatedNames[0]);
    }
    setClassTimetables(updatedTimetables);
    setClassTopics(updatedTopics);
  };

  const handleClassNameChange = (index, newName) => {
    let oldName = classNames[index];
    if (oldName === newName) return;
    let updatedNames = [...classNames];
    updatedNames[index] = newName;
    setClassNames(updatedNames);

    let updatedTimetables = { ...classTimetables };
    updatedTimetables[newName] = updatedTimetables[oldName] || {};
    delete updatedTimetables[oldName];
    setClassTimetables(updatedTimetables);

    let updatedTopics = { ...classTopics };
    updatedTopics[newName] = updatedTopics[oldName] || {};
    delete updatedTopics[oldName];
    setClassTopics(updatedTopics);

    if (activeTabClass === oldName) {
      setActiveTabClass(newName);
    }
  };

  const handleTimetableChange = (day, hours) => {
    let currentTable = classTimetables[activeTabClass] || {};
    setClassTimetables({
      ...classTimetables,
      [activeTabClass]: {
        ...currentTable,
        [day]: Number(hours)
      }
    });
  };

  const handleAddTopic = (e) => {
    e.preventDefault();
    if (!newTopicName.trim()) return;
    let currentList = classTopics[activeTabClass] || [];
    setClassTopics({
      ...classTopics,
      [activeTabClass]: [...currentList, { name: newTopicName.trim(), weight: Number(newTopicWeight) }]
    });
    setNewTopicName('');
    setNewTopicWeight(2);
  };

  const handleRemoveTopic = (index) => {
    let currentList = classTopics[activeTabClass] || [];
    setClassTopics({
      ...classTopics,
      [activeTabClass]: currentList.filter((_, i) => i !== index)
    });
  };

  const generateSchedule = () => {
    let generatedPlan = {};
    let weekDaysList = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

    classNames.forEach((className) => {
      let topicsInput = classTopics[className] || [];
      let timetable = classTimetables[className] || {};
      if (topicsInput.length === 0 || weeksCount <= 0) return;

      let weeklyCapacitySum = weekDaysList.reduce((acc, day) => acc + (timetable[day] || 0), 0);
      let totalAvailableHours = weeklyCapacitySum * weeksCount;

      let rawModules = [];
      topicsInput.forEach((topic) => {
        let tCount = topic.weight === 3 ? 2 : topic.weight === 2 ? 2 : 1;
        let pCount = topic.weight === 3 ? 2 : topic.weight === 2 ? 1 : 1;
        let rCount = topic.weight === 3 ? 2 : topic.weight === 2 ? 2 : 1;

        for (let i = 0; i < tCount; i++) {
          rawModules.push({ topic: topic.name, type: 'Teaching & Concept Introduction', baseWeight: topic.weight });
        }
        for (let i = 0; i < pCount; i++) {
          rawModules.push({ topic: topic.name, type: 'Guided Practice & Exercises', baseWeight: topic.weight });
        }
        for (let i = 0; i < rCount; i++) {
          rawModules.push({ topic: topic.name, type: 'Revision & Assessment', baseWeight: topic.weight });
        }
      });

      let totalRequestedUnits = rawModules.length;
      let scaleFactor = totalRequestedUnits > totalAvailableHours && totalAvailableHours > 0 
        ? totalAvailableHours / totalRequestedUnits 
        : 1.0;

      let taskQueue = rawModules.map((mod) => ({
        ...mod,
        duration: Number(Math.max(0.25, mod.baseWeight === 3 ? 1.0 * scaleFactor : mod.baseWeight === 2 ? 0.9 * scaleFactor : 0.75 * scaleFactor).toFixed(2))
      }));

      let classWeekPlan = {};
      let currentTaskIndex = 0;

      for (let w = 1; w <= weeksCount; w++) {
        let weekKey = `Week ${w}`;
        let weekDaysMap = {};

        weekDaysList.forEach((dayName) => {
          let dailyCapacity = timetable[dayName] || 0;
          if (dailyCapacity <= 0 || currentTaskIndex >= taskQueue.length) return;

          let daySlots = [];
          let hoursLeftToday = dailyCapacity;

          while (hoursLeftToday > 0 && currentTaskIndex < taskQueue.length) {
            let task = taskQueue[currentTaskIndex];

            if (task.duration <= hoursLeftToday) {
              daySlots.push({ ...task });
              hoursLeftToday -= task.duration;
              currentTaskIndex++;
            } else {
              let fitDuration = Number(hoursLeftToday.toFixed(2));
              daySlots.push({
                ...task,
                duration: fitDuration,
                type: `${task.type} (Part)`
              });
              task.duration = Number((task.duration - fitDuration).toFixed(2));
              hoursLeftToday = 0;
            }
          }

          if (daySlots.length > 0) {
            weekDaysMap[dayName] = daySlots;
          }
        });

        classWeekPlan[weekKey] = weekDaysMap;
      }

      generatedPlan[className] = classWeekPlan;
    });

    setSchedule(generatedPlan);
  };

  const getBadgeStyle = (type) => {
    if (type.includes('Practice')) {
      return { backgroundColor: '#fef3c7', color: '#b45309', border: '1px solid #fde68a' };
    } else if (type.includes('Revision')) {
      return { backgroundColor: '#d1fae5', color: '#065f46', border: '1px solid #a7f3d0' };
    }
    return { backgroundColor: '#dbeafe', color: '#1e40af', border: '1px solid #bfdbfe' };
  };

  return (
    <div style={styles.container}>
      <div style={styles.maxWrapper}>
        
        {/* Header with App Switcher */}
        <header style={styles.header}>
          <div>
            <h1 style={styles.headerTitle}>🏫 Academic Suite & Planner</h1>
            <p style={styles.headerSub}>
              Manage curriculum plans or generate school timetables.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={() => setActiveApp('planner')}
              style={{
                ...styles.switchButton,
                backgroundColor: activeApp === 'planner' ? '#4f46e5' : '#f1f5f9',
                color: activeApp === 'planner' ? '#ffffff' : '#475569',
              }}
            >
              📖 Curriculum Planner
            </button>
            <button
              onClick={() => setActiveApp('timetable')}
              style={{
                ...styles.switchButton,
                backgroundColor: activeApp === 'timetable' ? '#4f46e5' : '#f1f5f9',
                color: activeApp === 'timetable' ? '#ffffff' : '#475569',
              }}
            >
              ⚡ Timetable Generator
            </button>
          </div>
        </header>

        {/* Conditional Rendering based on active view */}
        {activeApp === 'timetable' ? (
          <Timetable onBack={() => setActiveApp('planner')} />
        ) : (
          <div style={styles.gridContainer}>
            {/* Configuration Panel */}
            <div style={styles.column}>
              <div style={styles.card}>
                <h2 style={styles.cardTitle}>⏱️ Classes & Duration Setup</h2>
                
                <div style={styles.mb}>
                  <label style={styles.label}>Number of Classes: <span style={{ color: '#4f46e5' }}>{classesCount} Classes</span></label>
                  <input
                    type="range"
                    min="1"
                    max="5"
                    value={classesCount}
                    onChange={(e) => handleClassesCountChange(Number(e.target.value))}
                    style={styles.rangeInput}
                  />
                </div>

                <div style={styles.mb}>
                  <label style={styles.label}>Class Identifiers:</label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {classNames.map((cName, idx) => (
                      <input
                        key={idx}
                        type="text"
                        value={cName}
                        onChange={(e) => handleClassNameChange(idx, e.target.value)}
                        style={styles.textInput}
                        placeholder={`Class ${idx + 1}`}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <label style={styles.label}>Planning Timeline: <span style={{ color: '#4f46e5' }}>{weeksCount} Weeks</span></label>
                  <input
                    type="range"
                    min="1"
                    max="8"
                    value={weeksCount}
                    onChange={(e) => setWeeksCount(Number(e.target.value))}
                    style={styles.rangeInput}
                  />
                </div>
              </div>

              <div style={styles.card}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <h2 style={{ ...styles.cardTitle, margin: 0 }}>📚 Daily Load & Topics</h2>
                </div>

                <div style={{ display: 'flex', gap: '4px', marginBottom: '10px', flexWrap: 'wrap' }}>
                  {classNames.map((cName) => (
                    <button
                      key={cName}
                      type="button"
                      onClick={() => setActiveTabClass(cName)}
                      style={{
                        fontSize: '11px',
                        padding: '5px 8px',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        border: 'none',
                        fontWeight: 600,
                        backgroundColor: activeTabClass === cName ? '#4f46e5' : '#f1f5f9',
                        color: activeTabClass === cName ? '#ffffff' : '#475569',
                      }}
                    >
                      {cName}
                    </button>
                  ))}
                </div>

                <div style={{ display: 'flex', borderBottom: '1px solid #e2e8f0', marginBottom: '12px' }}>
                  <button
                    type="button"
                    onClick={() => setActiveConfigTab('timetable')}
                    style={{
                      flex: 1,
                      padding: '8px',
                      fontSize: '12px',
                      fontWeight: 600,
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: activeConfigTab === 'timetable' ? '#4f46e5' : '#64748b',
                      borderBottom: activeConfigTab === 'timetable' ? '2px solid #4f46e5' : 'none',
                    }}
                  >
                    Daily Limits
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveConfigTab('topics')}
                    style={{
                      flex: 1,
                      padding: '8px',
                      fontSize: '12px',
                      fontWeight: 600,
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: activeConfigTab === 'topics' ? '#4f46e5' : '#64748b',
                      borderBottom: activeConfigTab === 'topics' ? '2px solid #4f46e5' : 'none',
                    }}
                  >
                    Topics
                  </button>
                </div>

                <p style={{ fontSize: '11px', color: '#4f46e5', fontWeight: 500, margin: '0 0 10px 0' }}>
                  Configuring: <strong>{activeTabClass}</strong>
                </p>

                {activeConfigTab === 'timetable' ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '15px' }}>
                    {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => {
                      let hours = (classTimetables[activeTabClass] && classTimetables[activeTabClass][day]) ?? 0;
                      return (
                        <div key={day} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px', background: '#f8fafc', padding: '6px 10px', borderRadius: '6px', border: '1px solid #f1f5f9' }}>
                          <span style={{ fontWeight: 500, color: '#334155' }}>{day}</span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <input
                              type="number"
                              min="0"
                              max="3"
                              value={hours}
                              onChange={(e) => handleTimetableChange(day, e.target.value)}
                              style={{ width: '45px', padding: '4px', textAlign: 'center', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '12px' }}
                            />
                            <span style={{ color: '#64748b', fontSize: '11px' }}>hrs</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div>
                    <form onSubmit={handleAddTopic} style={styles.mb}>
                      <div style={{ marginBottom: '8px' }}>
                        <input
                          type="text"
                          placeholder="Topic Name (e.g. Algebra)"
                          value={newTopicName}
                          onChange={(e) => setNewTopicName(e.target.value)}
                          style={styles.textInput}
                        />
                      </div>
                      <div style={styles.flexRow}>
                        <span style={{ fontSize: '11px', color: '#64748b' }}>Priority (1-3):</span>
                        <input
                          type="number"
                          min="1"
                          max="3"
                          value={newTopicWeight}
                          onChange={(e) => setNewTopicWeight(e.target.value)}
                          style={styles.numberInput}
                        />
                        <button type="submit" style={styles.addButton}>+ Add</button>
                      </div>
                    </form>

                    <div style={styles.topicsList}>
                      {(classTopics[activeTabClass] || []).map((topic, index) => (
                        <div key={index} style={styles.topicItem}>
                          <div>
                            <p style={{ margin: 0, fontWeight: 500, color: '#334155' }}>{index + 1}. {topic.name}</p>
                            <span style={{ fontSize: '11px', color: '#4f46e5', fontWeight: 600 }}>Priority: Level {topic.weight}</span>
                          </div>
                          <button onClick={() => handleRemoveTopic(index)} style={styles.deleteButton}>✕</button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <button onClick={generateSchedule} style={styles.generateButton}>
                  ⚡ Run Curriculum Plan Generator
                </button>
              </div>
            </div>

            {/* Schedule Display Panel */}
            <div style={{ ...styles.column, flex: 2 }}>
              <div style={{ ...styles.card, minHeight: '500px' }}>
                <h2 style={styles.cardTitle}>📅 Optimized Teaching Schedule</h2>

                {!schedule ? (
                  <div style={styles.emptyState}>
                    <p>Configure your strict daily hour caps and topics, <br/>then click <strong>"Run Curriculum Plan Generator"</strong>.</p>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '25px' }}>
                    {Object.keys(schedule).map((className) => (
                      <div key={className} style={{ border: '2px solid #e0e7ff', borderRadius: '10px', padding: '15px', backgroundColor: '#fafcff' }}>
                        <h3 style={{ margin: '0 0 12px 0', color: '#4338ca', fontSize: '16px', borderBottom: '1px solid #c7d2fe', paddingBottom: '6px' }}>
                          🏫 Class: {className}
                        </h3>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                          {Object.keys(schedule[className]).map((weekKey) => {
                            let weekDays = schedule[className][weekKey];
                            let totalWeekHours = Object.values(weekDays).flat().reduce((acc, curr) => acc + curr.duration, 0);

                            return (
                              <div key={weekKey} style={styles.weekCard}>
                                <div style={styles.weekHeader}>
                                  <span style={{ fontWeight: 'bold', color: '#1e293b', fontSize: '14px' }}>{weekKey}</span>
                                  <span style={{ fontSize: '12px', color: '#64748b' }}>Load: {totalWeekHours.toFixed(1)} Hours</span>
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '10px' }}>
                                  {Object.keys(weekDays).map((dayName) => {
                                    let daySessions = weekDays[dayName];
                                    if (!daySessions || daySessions.length === 0) return null;
                                    let totalDayHours = daySessions.reduce((acc, s) => acc + s.duration, 0);

                                    return (
                                      <div key={dayName} style={styles.daySubCard}>
                                        <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#4f46e5', marginBottom: '6px', borderBottom: '1px dashed #e2e8f0', paddingBottom: '3px' }}>
                                          {dayName} ({totalDayHours.toFixed(1)} hr slot)
                                        </div>
                                        <div style={styles.sessionsGrid}>
                                          {daySessions.map((session, sIdx) => (
                                            <div key={sIdx} style={styles.sessionBox}>
                                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                                <span style={{ fontWeight: 600, color: '#1e293b', fontSize: '12px' }}>{session.topic}</span>
                                                <span style={styles.durationBadge}>{session.duration} hr</span>
                                              </div>
                                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                                                <div style={{ ...styles.sessionTypeBadge, ...getBadgeStyle(session.type) }}>
                                                  {session.type}
                                                </div>
                                                <span style={{ fontSize: '10px', color: '#64748b', fontWeight: 600 }}>P: {session.baseWeight}</span>
                                              </div>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

const styles = {
  container: {
    minHeight: '100vh',
    backgroundColor: '#f8fafc',
    color: '#334155',
    padding: '20px',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
  maxWrapper: {
    maxWidth: '1100px',
    margin: '0 auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  header: {
    backgroundColor: '#ffffff',
    padding: '20px 24px',
    borderRadius: '12px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    border: '1px solid #e2e8f0',
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '15px',
  },
  headerTitle: {
    fontSize: '20px',
    fontWeight: 'bold',
    color: '#4f46e5',
    margin: '0 0 5px 0',
  },
  headerSub: {
    fontSize: '13px',
    color: '#64748b',
    margin: 0,
  },
  switchButton: {
    padding: '8px 14px',
    borderRadius: '8px',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer',
    border: 'none',
  },
  gridContainer: {
    display: 'flex',
    flexDirection: 'row',
    gap: '20px',
    flexWrap: 'wrap',
  },
  column: {
    flex: 1,
    minWidth: '280px',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  card: {
    backgroundColor: '#ffffff',
    padding: '20px',
    borderRadius: '12px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    border: '1px solid #e2e8f0',
  },
  cardTitle: {
    fontSize: '16px',
    fontWeight: 'bold',
    color: '#1e293b',
    marginTop: 0,
    marginBottom: '15px',
  },
  label: {
    display: 'block',
    fontSize: '13px',
    fontWeight: 500,
    color: '#475569',
    marginBottom: '8px',
  },
  mb: {
    marginBottom: '15px',
  },
  rangeInput: {
    width: '100%',
    cursor: 'pointer',
  },
  textInput: {
    width: '100%',
    padding: '8px 12px',
    fontSize: '13px',
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    outline: 'none',
    boxSizing: 'border-box',
  },
  flexRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  numberInput: {
    width: '50px',
    padding: '6px',
    fontSize: '13px',
    border: '1px solid #cbd5e1',
    borderRadius: '6px',
    textAlign: 'center',
  },
  addButton: {
    marginLeft: 'auto',
    backgroundColor: '#4f46e5',
    color: '#ffffff',
    border: 'none',
    padding: '7px 14px',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: 500,
    cursor: 'pointer',
  },
  topicsList: {
    maxHeight: '160px',
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    marginBottom: '15px',
    paddingRight: '4px',
  },
  topicItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    border: '1px solid #f1f5f9',
    padding: '8px 10px',
    borderRadius: '8px',
  },
  deleteButton: {
    background: 'none',
    border: 'none',
    color: '#94a3b8',
    cursor: 'pointer',
    fontSize: '14px',
  },
  generateButton: {
    width: '100%',
    backgroundColor: '#059669',
    color: '#ffffff',
    border: 'none',
    padding: '10px',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '350px',
    textAlign: 'center',
    color: '#94a3b8',
    fontSize: '14px',
  },
  weekCard: {
    border: '1px solid #cbd5e1',
    borderRadius: '8px',
    padding: '12px',
    backgroundColor: '#ffffff',
    boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
  },
  weekHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '2px solid #e2e8f0',
    paddingBottom: '6px',
  },
  daySubCard: {
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '6px',
    padding: '8px',
  },
  sessionsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
    gap: '8px',
  },
  sessionBox: {
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    padding: '8px',
    borderRadius: '6px',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  durationBadge: {
    fontSize: '10px',
    fontWeight: 'bold',
    color: '#4f46e5',
    backgroundColor: '#eef2ff',
    padding: '2px 5px',
    borderRadius: '4px',
  },
  sessionTypeBadge: {
    fontSize: '10px',
    padding: '3px 6px',
    borderRadius: '4px',
    fontWeight: 500,
    display: 'inline-block',
  },
};
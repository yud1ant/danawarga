import { useState, useEffect, useRef } from 'react';

const SPIN_DURATION_MS = 7000;

const getRandomInt = (min, max) => {
  const range = Math.max(1, max - min + 1);
  if (globalThis.crypto?.getRandomValues) {
    const value = new Uint32Array(1);
    globalThis.crypto.getRandomValues(value);
    return min + (value[0] % range);
  }
  return min + Math.floor(Math.random() * range);
};

const pickRandomParticipant = (participants = []) => {
  if (participants.length === 0) return null;
  if (globalThis.crypto?.getRandomValues) {
    const value = new Uint32Array(1);
    globalThis.crypto.getRandomValues(value);
    return participants[value[0] % participants.length];
  }
  return participants[Math.floor(Math.random() * participants.length)];
};

const getInitials = (name = '') => {
  const words = String(name).trim().split(/\s+/).filter(word => /^[\p{L}\d]/u.test(word));
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
};

const waktuTerlewat = (mulaiPada) => (mulaiPada ? Math.min(SPIN_DURATION_MS, Math.max(0, Date.now() - mulaiPada)) : 0);

// mulaiPada & putaranPenuh dipakai kocokan live: HP yang terlambat masuk ikut di tengah putaran yang sama.
export default function ArisanBottle({ participants = [], onFinish, targetWinnerId, mulaiPada = null, putaranPenuh = null }) {
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState(null);
  const [rotation, setRotation] = useState(0);
  const [lewat, setLewat] = useState(0);
  const [showConfetti, setShowConfetti] = useState(false);
  const spinTimerRef = useRef(null);

  const drawParticipants = participants
    .filter(participant => participant?.id)
    .map(participant => ({
      id: String(participant.id),
      name: String(participant.name || 'Warga'),
      slotNo: Number(participant.slotNo) || 1,
      totalSlots: Number(participant.totalSlots) || 1,
    }));
  const targetId = targetWinnerId ? String(targetWinnerId) : '';
  const initialCounts = drawParticipants.reduce((counts, participant) => {
    const initials = getInitials(participant.name);
    counts[initials] = (counts[initials] || 0) + 1;
    return counts;
  }, {});
  const initialOccurrences = {};
  const displayParticipants = drawParticipants.map(participant => {
    const initials = getInitials(participant.name);
    initialOccurrences[initials] = (initialOccurrences[initials] || 0) + 1;
    return {
      ...participant,
      initials,
      occurrence: initialOccurrences[initials],
      hasDuplicateInitials: initialCounts[initials] > 1,
    };
  });
  
  const startSpin = () => {
    if (spinning || drawParticipants.length === 0) return;
    
    setSpinning(true);
    setWinner(null);
    setShowConfetti(false);

    const winParticipant = drawParticipants.find(participant => participant.id === targetId)
      || pickRandomParticipant(drawParticipants);
    const winnerIndex = drawParticipants.findIndex(participant => participant.id === winParticipant?.id);

    // Calculate rotation: 
    // Each participant gets an equal point around the circle.
    const sliceAngle = 360 / (drawParticipants.length || 1);
    const fullTurns = putaranPenuh || getRandomInt(12, 18);
    const sudahLewat = waktuTerlewat(mulaiPada);
    setLewat(sudahLewat);
    const targetRotation = (360 * fullTurns) + (sliceAngle * (winnerIndex === -1 ? 0 : winnerIndex));
    
    setRotation(targetRotation);

    // Reveal the result only after the bottle fully stops.
    spinTimerRef.current = setTimeout(() => {
      setSpinning(false);
      setWinner(winParticipant);
      setShowConfetti(true);
      if (onFinish) onFinish(winParticipant);
    }, SPIN_DURATION_MS - sudahLewat);
  };

  // A keyed bottle instance spins once for the target selected by its parent.
  useEffect(() => {
    if (!targetId || spinning || winner) return undefined;
    const frameId = requestAnimationFrame(startSpin);
    return () => cancelAnimationFrame(frameId);
    // The parent changes the component key for every new draw attempt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetId]);

  useEffect(() => () => {
    if (spinTimerRef.current) clearTimeout(spinTimerRef.current);
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '16px 20px', minHeight: 'min(450px, 58dvh)', position: 'relative' }}>
      <style>{`
        .bottle-container {
          position: relative;
          width: 300px;
          height: 300px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: radial-gradient(circle, rgba(255,255,255,0.8) 0%, rgba(241,245,249,0.5) 100%);
          border-radius: 50%;
          box-shadow: 0 10px 40px rgba(0,0,0,0.05);
          border: 8px solid white;
        }

        .participant-name {
          position: absolute;
          width: 22px;
          height: 22px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          border: 1px solid #cbd5e1;
          background: #ffffff;
          font-weight: 900;
          font-size: 9px;
          color: #475569;
          text-transform: uppercase;
          transition: all 0.3s;
          box-sizing: border-box;
          line-height: 1;
        }

        .participant-name.active {
          color: #e11d48;
          border-color: #e11d48;
          background: #fff1f2;
          font-size: 10px;
          font-weight: 900;
          z-index: 12;
        }

        .participant-number {
          position: absolute;
          right: -3px;
          bottom: -3px;
          min-width: 12px;
          height: 12px;
          padding: 0 2px;
          border-radius: 6px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #1d4ed8;
          color: #fff;
          font-size: 8px;
          line-height: 1;
        }

        .bottle-sprite {
          width: 40px;
          height: 120px;
          background: #334155;
          border-radius: 10px 10px 40% 40%;
          position: relative;
          z-index: 10;
          box-shadow: 0 5px 15px rgba(0,0,0,0.2);
          transition: transform ${SPIN_DURATION_MS}ms cubic-bezier(0.12, 0.02, 0.12, 1);
        }

        .bottle-sprite::before {
          content: '🍾';
          position: absolute;
          top: -25px;
          left: 50%;
          transform: translateX(-50%);
          font-size: 30px;
        }

        .bottle-cap {
          position: absolute;
          top: 0;
          left: 50%;
          transform: translateX(-50%);
          width: 100%;
          height: 20px;
          background: #e11d48;
          border-radius: 5px 5px 0 0;
        }

        .confetti-piece {
          position: absolute;
          width: 10px;
          height: 10px;
          background: #e11d48;
          top: -10px;
          opacity: 0;
          animation: fall 3s infinite;
        }

        @keyframes fall {
          0% { transform: translateY(0) rotate(0deg); opacity: 1; }
          100% { transform: translateY(400px) rotate(720deg); opacity: 0; }
        }

        .winner-banner {
          margin-top: 30px;
          text-align: center;
          animation: pop 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        }

        @keyframes pop {
          0% { transform: scale(0); }
          100% { transform: scale(1); }
        }
      `}</style>

      {/* Confetti Effect */}
      {showConfetti && Array.from({ length: 20 }).map((_, i) => (
        <div 
          key={i} 
          className="confetti-piece" 
          style={{ 
            left: `${(i * 37) % 100}%`, 
            background: ['#e11d48', '#3b82f6', '#10b981', '#f59e0b'][i % 4],
            animationDelay: `${((i * 17) % 20) / 10}s`
          }} 
        />
      ))}

      <div className="bottle-container">
        {/* Participant initials in circle */}
        {displayParticipants.map((participant, i) => {
          const angle = (360 / displayParticipants.length) * i;
          const radius = displayParticipants.length > 24 ? 128 : displayParticipants.length > 12 ? 120 : 110;
          const x = radius * Math.cos((angle - 90) * (Math.PI / 180));
          const y = radius * Math.sin((angle - 90) * (Math.PI / 180));
          
          return (
            <div 
              key={participant.id}
              className={`participant-name ${winner?.id === participant.id ? 'active' : ''}`}
              title={`${participant.name} - Slot/nama ${participant.slotNo}/${participant.totalSlots}`}
              style={{ 
                left: `calc(50% + ${x}px - 11px)`, 
                top: `calc(50% + ${y}px - 11px)`,
              }}
            >
              {participant.initials}
              {participant.hasDuplicateInitials && <span className="participant-number">{participant.occurrence}</span>}
            </div>
          );
        })}

        {/* The Spinning Bottle */}
        <div 
          className="bottle-sprite" 
          style={{ transform: `rotate(${rotation}deg)`, transitionDelay: `-${lewat}ms` }}
        >
          <div className="bottle-cap" />
        </div>
      </div>

      <div style={{ marginTop: 20, width: '100%', maxWidth: 300 }}>
        {spinning && (
          <div style={{ textAlign: 'center', color: '#e11d48', fontWeight: 800 }}>
            Botol sedang berputar...
          </div>
        )}
        
        {winner && !spinning && (
          <div className="winner-banner">
            <div style={{ fontSize: 13, color: '#64748b', fontWeight: 600, marginBottom: 4 }}>🎉 Selamat kepada</div>
            <div style={{ fontSize: 28, fontWeight: 900, color: '#e11d48' }}>{winner.name}</div>
          </div>
        )}
      </div>
    </div>
  );
}

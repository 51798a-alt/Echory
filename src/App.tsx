import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, addDoc, serverTimestamp, doc, updateDoc, deleteDoc, orderBy } from 'firebase/firestore';
import { db } from './lib/firebase';
import { Echo, Shard, Interaction, EchoStatus, Group, GroupMessage } from './types';
import { useAuth } from './hooks/useAuth';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, MessageCircle, Sparkles, Trash2, Heart, Clock, Send, ChevronLeft, Brain, BookOpen, Users, UserPlus } from 'lucide-react';
import { cn, formatDate } from './lib/utils';
import { distillPersonality, getEchoResponse, getInterviewQuestion, getGroupEchoResponse } from './services/ai';

import { handleFirestoreError, OperationType } from './lib/firestore-error';

// --- Components ---

const Landing = () => {
  const { signIn } = useAuth();
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-2xl"
      >
        <span className="text-ethereal-blue uppercase tracking-[0.3em] text-xs font-semibold mb-4 block">The Eternal Echo</span>
        <h1 className="text-6xl md:text-8xl font-serif italic mb-6 leading-tight">Echory.</h1>
        <p className="text-xl text-white/60 font-light mb-12 max-w-lg mx-auto">
          Distill human essence into interactive AI personalities. Preserve memories, rebuild connections, and converse with the past.
        </p>
        <button 
          onClick={signIn}
          className="px-10 py-4 bg-white text-obsidian rounded-full font-medium hover:bg-ethereal-blue transition-colors flex items-center gap-3 mx-auto"
        >
          Begin Distillation <ChevronLeft className="rotate-180 w-5 h-5" />
        </button>
      </motion.div>
      
      <div className="fixed inset-0 -z-10 bg-[radial-gradient(circle_at_50%_50%,_rgba(165,243,252,0.05)_0%,_transparent_70%)]" />
    </div>
  );
};

const Header = () => {
  const { profile, logout } = useAuth();
  return (
    <header className="flex items-center justify-between p-6 max-w-7xl mx-auto w-full">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-full bg-ethereal-blue/20 flex items-center justify-center">
          <Sparkles className="w-4 h-4 text-ethereal-blue" />
        </div>
        <span className="font-serif italic text-xl tracking-wide">Echory</span>
      </div>
      <div className="flex items-center gap-4">
        {profile?.photoURL && <img src={profile.photoURL} alt="Profile" className="w-8 h-8 rounded-full border border-white/10" />}
        <button onClick={logout} className="text-sm text-white/40 hover:text-white transition-colors">Sign Out</button>
      </div>
    </header>
  );
};

const EchoCard: React.FC<{ echo: Echo, onClick: () => void }> = ({ echo, onClick }) => {
  return (
    <motion.button
      layoutId={echo.id}
      onClick={onClick}
      whileHover={{ y: -5 }}
      className="glass-panel p-6 text-left group memory-glow"
    >
      <div className="flex justify-between items-start mb-4">
        <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-ethereal-blue/10 transition-colors">
          <Heart className="w-6 h-6 text-ethereal-blue/50 group-hover:text-ethereal-blue transition-colors" />
        </div>
        {echo.status === 'distilling' && (
          <span className="text-[10px] uppercase tracking-wider bg-echo-amber/20 text-echo-amber px-2 py-1 rounded">Distilling...</span>
        )}
      </div>
      <h3 className="text-2xl mb-1">{echo.name}</h3>
      <p className="text-sm text-white/40 mb-4">{echo.relationship}</p>
      <div className="flex items-center gap-4 text-[10px] text-white/30 uppercase tracking-widest">
        <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {formatDate(echo.createdAt)}</span>
      </div>
    </motion.button>
  );
};

const EchoGallery = ({ 
  onSelectEcho, 
  onCreateNew, 
  onSelectGroup, 
  onCreateGroup 
}: { 
  onSelectEcho: (echo: Echo) => void, 
  onCreateNew: () => void,
  onSelectGroup: (group: Group) => void,
  onCreateGroup: () => void 
}) => {
  const { user } = useAuth();
  const [echoes, setEchoes] = useState<Echo[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [view, setView] = useState<'echoes' | 'groups'>('echoes');

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'echoes'), where('ownerId', '==', user.uid), orderBy('createdAt', 'desc'));
    const unsubscribeEchoes = onSnapshot(q, (snapshot) => {
      setEchoes(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Echo)));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'echoes');
    });

    const gq = query(collection(db, 'groups'), where('ownerId', '==', user.uid), orderBy('createdAt', 'desc'));
    const unsubscribeGroups = onSnapshot(gq, (snapshot) => {
      setGroups(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Group)));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'groups');
    });

    return () => {
      unsubscribeEchoes();
      unsubscribeGroups();
    };
  }, [user]);

  return (
    <main className="p-6 max-w-7xl mx-auto w-full">
      <div className="flex justify-between items-end mb-12">
        <div className="flex gap-8">
          <button 
            onClick={() => setView('echoes')}
            className={cn("text-5xl italic transition-all", view === 'echoes' ? "opacity-100" : "opacity-30 hover:opacity-50")}
          >
            The Echoes
          </button>
          <button 
            onClick={() => setView('groups')}
            className={cn("text-5xl italic transition-all", view === 'groups' ? "opacity-100" : "opacity-30 hover:opacity-50")}
          >
            Convocations
          </button>
        </div>
        
        {view === 'echoes' ? (
          <button 
            onClick={onCreateNew}
            className="w-14 h-14 rounded-full bg-white text-obsidian flex items-center justify-center hover:scale-110 transition-transform shadow-xl shadow-white/5"
          >
            <Plus className="w-6 h-6" />
          </button>
        ) : (
          <button 
            onClick={onCreateGroup}
            className="w-14 h-14 rounded-full bg-ethereal-blue text-obsidian flex items-center justify-center hover:scale-110 transition-transform shadow-xl shadow-ethereal-blue/10"
          >
            <UserPlus className="w-6 h-6" />
          </button>
        )}
      </div>

      <AnimatePresence mode="wait">
        {view === 'echoes' ? (
          <motion.div 
            key="echoes"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
          >
            {echoes.map(echo => (
              <EchoCard key={echo.id} echo={echo} onClick={() => onSelectEcho(echo)} />
            ))}
            {echoes.length === 0 && (
              <div className="col-span-full py-20 text-center glass-panel border-dashed">
                <p className="text-white/20 italic">No echoes have been beckoned yet.</p>
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div 
            key="groups"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
          >
            {groups.map(group => (
              <motion.button
                key={group.id}
                onClick={() => onSelectGroup(group)}
                whileHover={{ y: -5 }}
                className="glass-panel p-6 text-left group border-ethereal-blue/20 bg-ethereal-blue/5"
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="w-12 h-12 rounded-full bg-ethereal-blue/10 flex items-center justify-center">
                    <Users className="w-6 h-6 text-ethereal-blue" />
                  </div>
                  <div className="flex -space-x-3">
                    {group.participantEchoIds.slice(0, 3).map((_, i) => (
                      <div key={i} className="w-6 h-6 rounded-full bg-white/10 border border-obsidian" />
                    ))}
                    {group.participantEchoIds.length > 3 && (
                      <div className="w-6 h-6 rounded-full bg-white/5 border border-obsidian flex items-center justify-center text-[8px]">
                        +{group.participantEchoIds.length - 3}
                      </div>
                    )}
                  </div>
                </div>
                <h3 className="text-2xl mb-1 italic">{group.name}</h3>
                <p className="text-[10px] text-ethereal-blue/60 uppercase tracking-widest">{group.participantEchoIds.length} Participants</p>
              </motion.button>
            ))}
            {groups.length === 0 && (
              <div className="col-span-full py-20 text-center glass-panel border-dashed">
                <p className="text-white/20 italic">Create a Convocation to let Echoes speak together.</p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
};

// --- Constants ---

const CreateGroupModal = ({ onClose }: { onClose: () => void }) => {
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [echoes, setEchoes] = useState<Echo[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'echoes'), where('ownerId', '==', user.uid), where('status', '==', 'ready'));
    return onSnapshot(q, (snapshot) => {
      setEchoes(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Echo)));
    });
  }, [user]);

  const toggleEcho = (id: string) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || selectedIds.length < 1 || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await addDoc(collection(db, 'groups'), {
        ownerId: user.uid,
        name,
        participantEchoIds: selectedIds,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      onClose();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'groups');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-obsidian/90 backdrop-blur-md">
      <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="glass-panel max-w-md w-full p-8">
        <h2 className="text-3xl italic mb-6">Form a Convocation</h2>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-[10px] uppercase tracking-widest text-white/40 mb-2">Convocation Name</label>
            <input 
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Family Gathering" 
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 outline-none focus:border-ethereal-blue/50"
            />
          </div>
          <div>
             <label className="block text-[10px] uppercase tracking-widest text-white/40 mb-2">Select Participants ({selectedIds.length})</label>
             <div className="space-y-2 max-h-[200px] overflow-y-auto pr-2">
                {echoes.map(echo => (
                  <button
                    key={echo.id}
                    type="button"
                    onClick={() => toggleEcho(echo.id)}
                    className={cn(
                      "w-full p-3 rounded-xl border transition-all text-left flex justify-between items-center",
                      selectedIds.includes(echo.id) ? "bg-ethereal-blue/10 border-ethereal-blue/50" : "bg-white/5 border-white/5 hover:bg-white/10"
                    )}
                  >
                    <div>
                      <p className="text-sm font-medium">{echo.name}</p>
                      <p className="text-[10px] text-white/40 italic">{echo.relationship}</p>
                    </div>
                    {selectedIds.includes(echo.id) && <Sparkles className="w-4 h-4 text-ethereal-blue" />}
                  </button>
                ))}
                {echoes.length === 0 && <p className="text-xs text-white/20 italic">No ready Echoes available.</p>}
             </div>
          </div>
          <div className="flex gap-4 pt-4">
            <button type="button" onClick={onClose} className="flex-1 py-3 text-white/40 hover:text-white">Cancel</button>
            <button type="submit" disabled={isSubmitting || selectedIds.length < 1} className="flex-2 py-3 bg-white text-obsidian rounded-xl font-bold disabled:opacity-50">Create Session</button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
};

const GroupChatView = ({ group, onBack }: { group: Group, onBack: () => void }) => {
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [participants, setParticipants] = useState<Echo[]>([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    // Fetch participants
    const q = query(collection(db, 'echoes'), where('__name__', 'in', group.participantEchoIds));
    onSnapshot(q, (snapshot) => {
      setParticipants(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Echo)));
    });

    // Fetch messages
    const mq = query(collection(db, 'groups', group.id, 'messages'), orderBy('timestamp', 'asc'));
    return onSnapshot(mq, (snapshot) => {
      setMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as GroupMessage)));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `groups/${group.id}/messages`);
    });
  }, [group]);

  const sendGroupMessage = async () => {
    if (!input.trim() || isTyping) return;
    const userMsg = input;
    setInput('');
    setIsTyping(true);

    try {
      // 1. User Message
      await addDoc(collection(db, 'groups', group.id, 'messages'), {
        groupId: group.id,
        content: userMsg,
        authorId: group.ownerId,
        authorName: 'You',
        authorType: 'user',
        timestamp: new Date().toISOString()
      });

      // 2. Let each echo respond sequentially or based on context
      // For this implementation, we pick 1-2 random participants to respond
      const respondents = [...participants].sort(() => Math.random() - 0.5).slice(0, Math.min(2, participants.length));
      
      const sessionHistory = messages.slice(-10).map(m => ({
        role: m.authorType === 'user' ? 'user' as const : 'model' as const,
        authorName: m.authorName,
        text: m.content
      }));

      for (const echo of respondents) {
        // Build specific context for this echo
        const response = await getGroupEchoResponse(echo.name, echo.relationship, echo.distilledCore, [
          ...sessionHistory,
          { role: 'user', authorName: 'You', text: userMsg }
        ]);

        await addDoc(collection(db, 'groups', group.id, 'messages'), {
          groupId: group.id,
          content: response,
          authorId: echo.id,
          authorName: echo.name,
          authorType: 'echo',
          timestamp: new Date().toISOString()
        });
        
        // Brief delay between responses
        await new Promise(r => setTimeout(r, 1000));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `groups/${group.id}/messages`);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-4xl mx-auto w-full p-6">
      <div className="flex items-center justify-between mb-8">
        <button onClick={onBack} className="flex items-center gap-2 text-white/40 hover:text-white transition-colors">
          <ChevronLeft className="w-4 h-4" /> Back to Convocations
        </button>
        <div className="flex -space-x-2">
          {participants.map(p => (
            <div key={p.id} title={p.name} className="w-8 h-8 rounded-full bg-ethereal-blue/20 border border-obsidian flex items-center justify-center overflow-hidden">
               <span className="text-[10px]">{p.name[0]}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col h-[700px] glass-panel p-0 overflow-hidden border-ethereal-blue/20">
        <div className="p-4 border-b border-white/5 bg-white/5 flex justify-between items-center">
          <div>
            <h2 className="text-xl italic">{group.name}</h2>
            <p className="text-[10px] text-white/20 uppercase tracking-widest">{participants.map(p => p.name).join(', ')}</p>
          </div>
          <Users className="w-5 h-5 text-ethereal-blue/50" />
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide">
          {messages.length === 0 && (
             <div className="h-full flex flex-col items-center justify-center text-center p-8 opacity-30">
               <Users className="w-12 h-12 mb-4" />
               <p className="italic">The convocation has gathered. Share a thought to begin.</p>
             </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={cn(
              "flex flex-col max-w-[85%] space-y-1",
              m.authorType === 'user' ? "ml-auto items-end" : "mr-auto items-start"
            )}>
              {m.authorType === 'echo' && (
                <span className="text-[10px] text-ethereal-blue/60 uppercase tracking-widest ml-1">{m.authorName}</span>
              )}
              <div className={cn(
                "p-4 rounded-2xl",
                m.authorType === 'user' ? "bg-ethereal-blue/10 rounded-tr-none text-white/90" : "bg-white/5 rounded-tl-none border border-white/5 italic"
              )}>
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{m.content}</p>
              </div>
            </div>
          ))}
          {isTyping && (
             <div className="flex flex-col items-start mr-auto">
                <div className="bg-white/5 p-4 rounded-2xl rounded-tl-none border border-white/5 flex gap-1">
                  <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1 }} className="w-1.5 h-1.5 rounded-full bg-ethereal-blue" />
                  <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1, delay: 0.2 }} className="w-1.5 h-1.5 rounded-full bg-ethereal-blue" />
                  <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1, delay: 0.4 }} className="w-1.5 h-1.5 rounded-full bg-ethereal-blue" />
                </div>
              </div>
          )}
          <div ref={(el) => el?.scrollIntoView({ behavior: 'smooth' })} />
        </div>

        <div className="p-4 border-t border-white/10 bg-white/5">
          <div className="flex items-center gap-3">
             <input 
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendGroupMessage()}
              placeholder="Address the gathering..."
              className="flex-1 bg-white/5 border border-white/10 rounded-full px-6 py-3 outline-none focus:border-ethereal-blue/30"
            />
            <button 
              onClick={sendGroupMessage}
              disabled={!input.trim() || isTyping}
              className="w-12 h-12 rounded-full bg-white text-obsidian flex items-center justify-center hover:bg-ethereal-blue transition-colors disabled:opacity-30"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

const CreateEchoModal = ({ onClose }: { onClose: () => void }) => {
  const { user } = useAuth();
  const [step, setStep] = useState(1); // 1: Info, 2: Method, 3: Content
  const [method, setMethod] = useState<'interview' | 'archive' | null>(null);
  
  const [name, setName] = useState('');
  const [relationship, setRelationship] = useState('');
  const [archiveContent, setArchiveContent] = useState('');
  
  // Dynamic Interview State
  const [interviewHistory, setInterviewHistory] = useState<{ role: 'user' | 'model', text: string }[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState('How would you describe their core personality in a single memory?');
  const [currentOptions, setCurrentOptions] = useState<string[]>(['Patient and kind', 'Bold and adventurous', 'Reserved but warm', 'A force of nature']);
  const [currentAnswer, setCurrentAnswer] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [questionCount, setQuestionCount] = useState(0);
  
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Initialize first question when entering interview step
  useEffect(() => {
    if (step === 3 && method === 'interview' && questionCount === 0) {
      setQuestionCount(1);
    }
  }, [step, method]);

  const handleIdentitySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStep(2);
  };

  const handleNextQuestion = async (selectedOption?: string) => {
    const answer = selectedOption || currentAnswer;
    if (!answer.trim() || isAsking) return;
    setIsAsking(true);
    
    const newHistory: { role: 'user' | 'model', text: string }[] = [
      ...interviewHistory,
      { role: 'model', text: currentQuestion },
      { role: 'user', text: answer }
    ];
    setInterviewHistory(newHistory);
    setCurrentAnswer('');
    setCurrentOptions([]);

    try {
      const { question, options } = await getInterviewQuestion(name, relationship, newHistory);
      setCurrentQuestion(question);
      setCurrentOptions(options);
      setQuestionCount(prev => prev + 1);
    } catch (err) {
      console.error(err);
      setCurrentQuestion("Tell me something else that makes them who they are.");
      setCurrentOptions(["Their laugh", "Their resilience", "Their humor", "Their passion"]);
    } finally {
      setIsAsking(false);
    }
  };

  const finalizeCreation = async () => {
    if (!user || isSubmitting) return;
    setIsSubmitting(true);
    try {
      // 1. Create the Echo
      const echoRef = await addDoc(collection(db, 'echoes'), {
        ownerId: user.uid,
        name,
        relationship,
        distilledCore: '',
        status: 'distilling',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      // 2. Add the Shards based on method
      if (method === 'interview') {
        // Include the last question/answer if any
        let finalHistory = [...interviewHistory];
        if (currentAnswer.trim()) {
           finalHistory.push({ role: 'model', text: currentQuestion });
           finalHistory.push({ role: 'user', text: currentAnswer });
        }

        for (let i = 0; i < finalHistory.length; i += 2) {
          const q = finalHistory[i];
          const a = finalHistory[i+1];
          if (q && a) {
            await addDoc(collection(db, 'echoes', echoRef.id, 'shards'), {
              echoId: echoRef.id,
              content: `Q: ${q.text}\nA: ${a.text}`,
              type: 'vibe_description',
              timestamp: new Date().toISOString()
            });
          }
        }
      } else if (method === 'archive') {
        const fragments = archiveContent.split('\n\n').filter(p => p.trim());
        for (const frag of fragments) {
          await addDoc(collection(db, 'echoes', echoRef.id, 'shards'), {
            echoId: echoRef.id,
            content: frag,
            type: 'chat_log',
            timestamp: new Date().toISOString()
          });
        }
      }

      onClose();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'echoes');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-obsidian/90 backdrop-blur-md"
    >
      <motion.div 
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="glass-panel max-w-2xl w-full p-8 md:p-12 relative overflow-hidden"
      >
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div key="step1" initial={{ x: 20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -20, opacity: 0 }} className="space-y-8">
              <div>
                <h2 className="text-4xl italic mb-2">Identify the Essence</h2>
                <p className="text-white/40">Who are you looking to reconnect with?</p>
              </div>
              <form onSubmit={handleIdentitySubmit} className="space-y-6">
                <div>
                  <label className="block text-[10px] uppercase tracking-widest text-white/40 mb-2">Subject Name</label>
                  <input 
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Grandma Rose" 
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-6 py-4 text-xl outline-none focus:border-ethereal-blue/50 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-widest text-white/40 mb-2">Relationship</label>
                  <input 
                    required
                    value={relationship}
                    onChange={(e) => setRelationship(e.target.value)}
                    placeholder="e.g. Beloved Grandmother" 
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-6 py-4 outline-none focus:border-ethereal-blue/50 transition-colors text-white/60"
                  />
                </div>
                <div className="flex gap-4 pt-4">
                  <button type="button" onClick={onClose} className="flex-1 py-4 text-white/40 hover:text-white transition-colors">Cancel</button>
                  <button type="submit" className="flex-2 py-4 bg-white text-obsidian rounded-xl font-medium flex items-center justify-center gap-2">Next Step <ChevronLeft className="rotate-180 w-4 h-4" /></button>
                </div>
              </form>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div key="step2" initial={{ x: 20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -20, opacity: 0 }} className="space-y-8 text-center py-8">
              <div>
                <h2 className="text-4xl italic mb-2">Method of Distillation</h2>
                <p className="text-white/40 max-w-sm mx-auto">How would you like to feed the Echo her memories?</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button 
                  onClick={() => { setMethod('interview'); setStep(3); }}
                  className="glass-panel p-8 group hover:bg-ethereal-blue/5 transition-all text-left border-white/5"
                >
                  <div className="w-12 h-12 rounded-full bg-ethereal-blue/10 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                    <MessageCircle className="text-ethereal-blue" />
                  </div>
                  <h3 className="text-xl mb-1 italic">Guided Interview</h3>
                  <p className="text-xs text-white/40 leading-relaxed">A series of evocative questions to help build a deep personality profile.</p>
                </button>
                <button 
                  onClick={() => { setMethod('archive'); setStep(3); }}
                  className="glass-panel p-8 group hover:bg-echo-amber/5 transition-all text-left border-white/5"
                >
                  <div className="w-12 h-12 rounded-full bg-echo-amber/10 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                    <BookOpen className="text-echo-amber" />
                  </div>
                  <h3 className="text-xl mb-1 italic">Memory Deposit</h3>
                  <p className="text-xs text-white/40 leading-relaxed">Directly upload/paste chat logs, diary entries, or transcriptions.</p>
                </button>
              </div>
              <button onClick={() => setStep(1)} className="text-white/20 hover:text-white transition-colors text-sm underline px-4 py-2">Go Back</button>
            </motion.div>
          )}

          {step === 3 && method === 'interview' && (
            <motion.div key="step3a" initial={{ x: 20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -20, opacity: 0 }} className="flex flex-col h-[600px]">
              <div className="flex justify-between items-center mb-6">
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase tracking-[0.3em] text-ethereal-blue font-semibold">Resonance Session</span>
                  <span className="text-xs text-white/30 italic">{questionCount} interactions deep</span>
                </div>
                <div className="flex gap-3 items-center">
                  <button 
                    onClick={finalizeCreation}
                    disabled={isSubmitting || questionCount < 1}
                    className="px-4 py-1.5 bg-ethereal-blue text-obsidian rounded-full text-[10px] font-bold hover:bg-white transition-colors uppercase tracking-wider"
                  >
                    {isSubmitting ? "Distilling..." : "Finalize Echo"}
                  </button>
                  <button onClick={() => setStep(2)} className="text-white/20 hover:text-white text-xs px-2">Exit Session</button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto space-y-6 mb-6 pr-2 scrollbar-hide">
                <div className="flex flex-col items-start mr-auto max-w-[85%]">
                  <div className="bg-white/5 p-4 rounded-2xl rounded-tl-none border border-white/5 italic text-sm text-white/80">
                    Tell me about {name}. How would you describe their core personality in a single memory?
                  </div>
                </div>
                
                {interviewHistory.map((msg, i) => (
                  <div key={i} className={cn(
                    "flex flex-col max-w-[85%] space-y-1",
                    msg.role === 'user' ? "ml-auto items-end" : "mr-auto items-start"
                  )}>
                    <div className={cn(
                      "p-4 rounded-2xl text-sm leading-relaxed",
                      msg.role === 'user' ? "bg-ethereal-blue/10 rounded-tr-none text-white/90" : "bg-white/5 rounded-tl-none border border-white/5 italic"
                    )}>
                      {msg.text}
                    </div>
                  </div>
                ))}

                {isAsking && (
                  <div className="flex flex-col items-start mr-auto">
                    <div className="bg-white/5 p-4 rounded-2xl rounded-tl-none border border-white/5 flex gap-1">
                      <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1 }} className="w-1.5 h-1.5 rounded-full bg-ethereal-blue" />
                      <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1, delay: 0.2 }} className="w-1.5 h-1.5 rounded-full bg-ethereal-blue" />
                      <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1, delay: 0.4 }} className="w-1.5 h-1.5 rounded-full bg-ethereal-blue" />
                    </div>
                  </div>
                )}
                
                {!isAsking && (
                   <div className="flex flex-col items-start mr-auto max-w-[85%]">
                    <div className="bg-white/5 p-4 rounded-2xl rounded-tl-none border border-white/5 italic text-sm text-white/80">
                      {currentQuestion}
                    </div>
                    
                    {currentOptions.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-4">
                        {currentOptions.map((opt, i) => (
                          <button
                            key={i}
                            onClick={() => handleNextQuestion(opt)}
                            className="px-4 py-2 bg-ethereal-blue/10 border border-ethereal-blue/30 rounded-full text-xs text-ethereal-blue hover:bg-ethereal-blue hover:text-obsidian transition-all"
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                <div ref={(el) => el?.scrollIntoView({ behavior: 'smooth' })} />
              </div>

              <div className="relative">
                <textarea 
                  autoFocus
                  value={currentAnswer}
                  onChange={(e) => setCurrentAnswer(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleNextQuestion();
                    }
                  }}
                  placeholder="Share a thought, a story, a feeling..."
                  className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 pr-16 min-h-[80px] max-h-[160px] outline-none focus:border-ethereal-blue/30 text-base italic transition-all resize-none"
                />
                <button 
                  onClick={handleNextQuestion}
                  disabled={!currentAnswer.trim() || isAsking}
                  className="absolute right-4 bottom-4 w-10 h-10 rounded-full bg-white text-obsidian flex items-center justify-center disabled:opacity-30 transition-all hover:bg-ethereal-blue"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}

          {step === 3 && method === 'archive' && (
            <motion.div key="step3b" initial={{ x: 20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -20, opacity: 0 }} className="space-y-8">
              <div>
                <h2 className="text-4xl italic mb-2">The Archive Deposit</h2>
                <p className="text-white/40">Paste anything that represents her—letters, chat exports, or your own recollections.</p>
              </div>
              <textarea 
                autoFocus
                value={archiveContent}
                onChange={(e) => setArchiveContent(e.target.value)}
                placeholder="Separating paragraphs with a double line break creates individual memory shards..."
                className="w-full bg-white/5 border border-white/10 rounded-xl px-6 py-4 min-h-[300px] outline-none focus:border-echo-amber/50 font-mono text-sm leading-relaxed"
              />
              <div className="flex justify-between items-center pt-4">
                <button onClick={() => setStep(2)} className="px-6 py-3 text-white/40 hover:text-white">Change Method</button>
                <button 
                  onClick={finalizeCreation}
                  disabled={!archiveContent.trim() || isSubmitting}
                  className="px-10 py-4 bg-echo-amber text-obsidian rounded-xl font-bold disabled:opacity-50"
                >
                   {isSubmitting ? "Processing Memories..." : "Deposit & Distill"}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Decorative corner element */}
        <div className="absolute -top-12 -right-12 w-32 h-32 bg-ethereal-blue/10 blur-3xl pointer-events-none rounded-full" />
      </motion.div>
    </motion.div>
  );
};

const EchoDetail = ({ echo, onBack }: { echo: Echo, onBack: () => void }) => {
  const [shards, setShards] = useState<Shard[]>([]);
  const [newShard, setNewShard] = useState('');
  const [shardType, setShardType] = useState<Shard['type']>('memory_note');
  const [isDistilling, setIsDistilling] = useState(false);
  const [activeTab, setActiveTab] = useState<'shards' | 'chat'>('shards');
  const [messages, setMessages] = useState<Interaction[]>([]);
  const [input, setInput] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'echoes', echo.id, 'shards'), orderBy('timestamp', 'asc'));
    return onSnapshot(q, (snapshot) => {
      setShards(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Shard)));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `echoes/${echo.id}/shards`);
    });
  }, [echo.id]);

  useEffect(() => {
    const q = query(collection(db, 'echoes', echo.id, 'interactions'), orderBy('timestamp', 'asc'));
    return onSnapshot(q, (snapshot) => {
      setMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Interaction)));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `echoes/${echo.id}/interactions`);
    });
  }, [echo.id]);

  const addShard = async () => {
    if (!newShard.trim()) return;
    const path = `echoes/${echo.id}/shards`;
    try {
      await addDoc(collection(db, 'echoes', echo.id, 'shards'), {
        echoId: echo.id,
        content: newShard,
        type: shardType,
        timestamp: new Date().toISOString()
      });
      setNewShard('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const startDistillation = async () => {
    if (shards.length === 0) return;
    setIsDistilling(true);
    const path = `echoes/${echo.id}`;
    try {
      const core = await distillPersonality(echo.name, echo.relationship, shards);
      await updateDoc(doc(db, 'echoes', echo.id), {
        distilledCore: core,
        status: 'ready',
        updatedAt: new Date().toISOString()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setIsDistilling(false);
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || !echo.distilledCore) return;
    const userMsg = input;
    setInput('');

    const path = `echoes/${echo.id}/interactions`;
    try {
      await addDoc(collection(db, 'echoes', echo.id, 'interactions'), {
        echoId: echo.id,
        userId: echo.ownerId,
        message: userMsg,
        role: 'user',
        timestamp: new Date().toISOString()
      });

      const history = messages.map(m => ({ role: m.role, text: m.message }));
      const response = await getEchoResponse(echo.distilledCore, history, userMsg);
      await addDoc(collection(db, 'echoes', echo.id, 'interactions'), {
        echoId: echo.id,
        userId: echo.ownerId,
        message: response || "...",
        role: 'model',
        timestamp: new Date().toISOString()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-4xl mx-auto w-full p-6">
      <button onClick={onBack} className="flex items-center gap-2 text-white/40 mb-8 hover:text-white transition-colors">
        <ChevronLeft className="w-4 h-4" /> Back to Gallery
      </button>

      <div className="flex flex-col md:flex-row justify-between items-start gap-8 mb-12">
        <div className="flex-1">
          <h2 className="text-5xl italic mb-2">{echo.name}</h2>
          <p className="text-white/40 italic">{echo.relationship}</p>
        </div>
        <div className="flex gap-4">
          <button 
            onClick={() => setActiveTab('shards')}
            className={cn("px-6 py-2 rounded-full transition-all", activeTab === 'shards' ? "bg-white text-obsidian" : "bg-white/5 hover:bg-white/10")}
          >
            Memories
          </button>
          <button 
           disabled={echo.status !== 'ready'}
            onClick={() => setActiveTab('chat')}
            className={cn("px-6 py-2 rounded-full transition-all flex items-center gap-2", activeTab === 'chat' ? "bg-white text-obsidian" : "bg-white/5 hover:bg-white/10", echo.status !== 'ready' && "opacity-50 cursor-not-allowed")}
          >
            <MessageCircle className="w-4 h-4" /> Chat
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'shards' ? (
          <motion.div key="shards" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-6">
                <div className="glass-panel p-6">
                  <h4 className="text-[10px] uppercase tracking-widest text-white/40 mb-4 flex items-center gap-2"><Sparkles className="w-3 h-3" /> Infuse Memory</h4>
                  <div className="space-y-4">
                    <select 
                      value={shardType}
                      onChange={(e) => setShardType(e.target.value as Shard['type'])}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm outline-none"
                    >
                      <option value="memory_note">General Memory</option>
                      <option value="chat_log">Chat History</option>
                      <option value="vibe_description">Personality Trait</option>
                    </select>
                    <textarea 
                      value={newShard}
                      onChange={(e) => setNewShard(e.target.value)}
                      placeholder="Describe a memory or paste a message..."
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 min-h-[120px] outline-none focus:border-ethereal-blue/50"
                    />
                    <button 
                      onClick={addShard}
                      className="w-full py-3 bg-white/10 rounded-xl hover:bg-white/20 transition-colors flex items-center justify-center gap-2"
                    >
                      <Plus className="w-4 h-4" /> Consign to Echo
                    </button>
                  </div>
                </div>

                <div className="glass-panel p-6 bg-ethereal-blue/5 border-ethereal-blue/20">
                  <h4 className="text-[10px] uppercase tracking-widest text-ethereal-blue mb-4 flex items-center gap-2"><Brain className="w-3 h-3" /> Core Distillation</h4>
                  <p className="text-xs text-white/50 mb-6 leading-relaxed">
                    Once enough memories are gathered, you can distill the Echo. This process analyzes all fragments to create a living personality.
                  </p>
                  <button 
                    disabled={isDistilling || shards.length === 0}
                    onClick={startDistillation}
                    className="w-full py-4 bg-ethereal-blue text-obsidian rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-white transition-colors disabled:opacity-50"
                  >
                   {isDistilling ? "Distilling..." : (echo.status === 'ready' ? "Re-Distill Personality" : "Distill Echo")}
                  </button>
                </div>
              </div>

              <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2">
                <h4 className="text-[10px] uppercase tracking-widest text-white/40 mb-2">Memory Fragments</h4>
                {shards.map(shard => (
                  <div key={shard.id} className="glass-panel p-4 text-sm relative group">
                    <span className="text-[10px] text-white/20 uppercase block mb-1">
                      {shard.type.replace('_', ' ')} • {formatDate(shard.timestamp)}
                    </span>
                    <p className="line-clamp-6">{shard.content}</p>
                    <button 
                      onClick={() => deleteDoc(doc(db, 'echoes', echo.id, 'shards', shard.id))}
                      className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity text-white/20 hover:text-red-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {shards.length === 0 && <p className="text-white/20 italic text-center py-10">No fragments found yet.</p>}
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div key="chat" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="flex flex-col h-[600px] glass-panel p-0 overflow-hidden">
            <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide">
              {messages.length === 0 && (
                <div className="h-full flex flex-col items-center justify-center text-center p-8">
                  <div className="w-16 h-16 rounded-full bg-ethereal-blue/10 flex items-center justify-center mb-4">
                    <Sparkles className="w-8 h-8 text-ethereal-blue" />
                  </div>
                  <p className="text-white/40 italic">The echo is listening. What would you like to say?</p>
                </div>
              )}
              {messages.map(m => (
                <div key={m.id} className={cn("flex flex-col max-w-[80%] space-y-1", m.role === 'user' ? "ml-auto items-end" : "mr-auto items-start")}>
                  <div className={cn(
                    "p-4 rounded-2xl", 
                    m.role === 'user' ? "bg-ethereal-blue/10 rounded-tr-none text-white/90" : "bg-white/5 rounded-tl-none border border-white/5"
                  )}>
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{m.message}</p>
                  </div>
                </div>
              ))}
            </div>
            
            <div className="p-4 border-t border-white/10 bg-white/5">
              <div className="flex items-center gap-3">
                <input 
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
                  placeholder={`Speak to ${echo.name}...`}
                  className="flex-1 bg-white/5 border border-white/10 rounded-full px-6 py-3 outline-none focus:border-ethereal-blue/30"
                />
                <button 
                  onClick={sendMessage}
                  className="w-12 h-12 rounded-full bg-white text-obsidian flex items-center justify-center hover:bg-ethereal-blue transition-colors"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

// --- Execution ---

export default function App() {
  const { user, loading } = useAuth();
  const [selectedEcho, setSelectedEcho] = useState<Echo | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isCreatingGroup, setIsCreatingGroup] = useState(false);

  if (loading) return (
    <div className="min-h-screen bg-obsidian flex items-center justify-center">
       <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 2 }} className="w-12 h-12 rounded-full bg-ethereal-blue/20 flex items-center justify-center">
        <Sparkles className="text-ethereal-blue" />
       </motion.div>
    </div>
  );

  if (!user) return <Landing />;

  return (
    <div className="min-h-screen bg-obsidian text-white/90 selection:bg-ethereal-blue/30 flex flex-col">
      <Header />
      <AnimatePresence mode="wait">
        {selectedEcho ? (
          <EchoDetail echo={selectedEcho} onBack={() => setSelectedEcho(null)} />
        ) : selectedGroup ? (
          <GroupChatView group={selectedGroup} onBack={() => setSelectedGroup(null)} />
        ) : (
          <EchoGallery 
            onSelectEcho={setSelectedEcho} 
            onCreateNew={() => setIsCreating(true)} 
            onSelectGroup={setSelectedGroup}
            onCreateGroup={() => setIsCreatingGroup(true)}
          />
        )}
      </AnimatePresence>
      
      <AnimatePresence>
        {isCreating && <CreateEchoModal onClose={() => setIsCreating(false)} />}
        {isCreatingGroup && <CreateGroupModal onClose={() => setIsCreatingGroup(false)} />}
      </AnimatePresence>

      {/* Atmospheric backgrounds */}
      <div className="fixed inset-0 pointer-events-none -z-10">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-ethereal-blue/5 blur-[120px] rounded-full" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-echo-amber/5 blur-[100px] rounded-full" />
      </div>
    </div>
  );
}

import { useState, useEffect } from 'react';
import { User, Save, Plus, Trash2 } from 'lucide-react';

const ProfileForm = ({ onProfileUpdate }) => {
  const [profile, setProfile] = useState({
    phone: '',
    address: '',
    linkedin: '',
    github: '',
    website: '',
    summary: '',
    experiences: [],
    education: [],
    skills: [],
    languages: [],
    hobbies: []
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const [skillsInput, setSkillsInput] = useState('');
  const [hobbiesInput, setHobbiesInput] = useState('');

  



  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const response = await fetch('/api/profiles', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      const data = await response.json();
      if (response.ok) {
        const profileData = data.profile || profile;
        setProfile(profileData);
        setSkillsInput(profileData.skills?.join(', ') || '');
        setHobbiesInput(profileData.hobbies?.join(', ') || '');

      }
    } catch (error) {
      console.error('Erreur chargement profil:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    const processedProfile = {
      ...profile,
      skills: skillsInput.split(',').map(s => s.trim()).filter(s => s.length > 0),
      hobbies: hobbiesInput.split(',').map(h => h.trim()).filter(h => h.length > 0)
    };


    try {
      const response = await fetch('/api/profiles', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(processedProfile)
      });

      const data = await response.json();
      
      if (response.ok) {
        setMessage('Profil mis à jour avec succès !');
        setProfile(data.profile);
        setSkillsInput(data.profile.skills?.join(', ') || '');
        setHobbiesInput(data.profile.hobbies?.join(', ') || '');
        onProfileUpdate && onProfileUpdate(data.profile);
      } else {
        setMessage(`Erreur: ${data.error}`);
      }
    } catch (error) {
      setMessage('Erreur lors de la sauvegarde');
    } finally {
      setLoading(false);
    }
  };

  // Gérer le changement dans le champ compétences
  const handleSkillsChange = (e) => {
    setSkillsInput(e.target.value);
  };

  const handleHobbiesChange = (e) => {
    setHobbiesInput(e.target.value);
  };

  const addExperience = () => {
    setProfile({
      ...profile,
      experiences: [
        ...profile.experiences,
        { title: '', company: '', startDate: '', endDate: '', description: '' }
      ]
    });
  };

  const removeExperience = (index) => {
    setProfile({
      ...profile,
      experiences: profile.experiences.filter((_, i) => i !== index)
    });
  };

  const updateExperience = (index, field, value) => {
    const newExperiences = [...profile.experiences];
    newExperiences[index] = { ...newExperiences[index], [field]: value };
    setProfile({ ...profile, experiences: newExperiences });
  };

  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700">
      <div className="flex items-center space-x-3 mb-6">
        <div className="p-2 bg-blue-100 dark:bg-blue-900/20 rounded-lg">
          <User className="w-6 h-6 text-blue-600 dark:text-blue-400" />
        </div>
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-900 dark:text-white">
            Mon Profil
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Complétez votre profil pour des documents personnalisés
          </p>
        </div>
      </div>

      {message && (
        <div className={`mb-4 p-3 rounded-lg text-sm ${
          message.includes('succès') 
            ? 'bg-green-50 text-green-800 dark:bg-green-900/20 dark:text-green-400'
            : 'bg-red-50 text-red-800 dark:bg-red-900/20 dark:text-red-400'
        }`}>
          {message}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Informations personnelles */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Téléphone
            </label>
            <input
              type="tel"
              value={profile.phone || ''}
              onChange={(e) => setProfile({...profile, phone: e.target.value})}
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Adresse
            </label>
            <input
              type="text"
              value={profile.address || ''}
              onChange={(e) => setProfile({...profile, address: e.target.value})}
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              LinkedIn
            </label>
            <input
              type="url"
              value={profile.linkedin || ''}
              onChange={(e) => setProfile({...profile, linkedin: e.target.value})}
              placeholder="https://linkedin.com/in/votre-profil"
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              GitHub
            </label>
            <input
              type="url"
              value={profile.github || ''}
              onChange={(e) => setProfile({...profile, github: e.target.value})}
              placeholder="https://github.com/votre-username"
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-900 dark:text-white"
            />
          </div>
        </div>

        {/* Résumé professionnel */}
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
            Résumé professionnel
          </label>
          <textarea
            value={profile.summary || ''}
            onChange={(e) => setProfile({...profile, summary: e.target.value})}
            rows={4}
            placeholder="Décrivez brièvement votre profil professionnel..."
            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-900 dark:text-white"
          />
        </div>

        {/* Expériences */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Expériences professionnelles
            </label>
            <button
              type="button"
              onClick={addExperience}
              className="flex items-center space-x-1 px-3 py-1 bg-blue-100 hover:bg-blue-200 dark:bg-blue-900/20 dark:hover:bg-blue-900/40 text-blue-700 dark:text-blue-400 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Ajouter</span>
            </button>
          </div>
          
          {profile.experiences.map((exp, index) => (
            <div key={index} className="mb-4 p-4 border border-slate-200 dark:border-slate-600 rounded-lg">
              <div className="flex justify-between items-start mb-3">
                <h4 className="font-medium text-slate-900 dark:text-slate-900 dark:text-white">Expérience {index + 1}</h4>
                <button
                  type="button"
                  onClick={() => removeExperience(index)}
                  className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Titre du poste"
                  value={exp.title || ''}
                  onChange={(e) => updateExperience(index, 'title', e.target.value)}
                  className="px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  placeholder="Entreprise"
                  value={exp.company || ''}
                  onChange={(e) => updateExperience(index, 'company', e.target.value)}
                  className="px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  placeholder="Date de début"
                  value={exp.startDate || ''}
                  onChange={(e) => updateExperience(index, 'startDate', e.target.value)}
                  className="px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  placeholder="Date de fin"
                  value={exp.endDate || ''}
                  onChange={(e) => updateExperience(index, 'endDate', e.target.value)}
                  className="px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-900 dark:text-white"
                />
              </div>
              <textarea
                placeholder="Description des missions"
                value={exp.description || ''}
                onChange={(e) => updateExperience(index, 'description', e.target.value)}
                rows={3}
                className="w-full mt-3 px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-900 dark:text-white"
              />
            </div>
          ))}
        </div>

        {/* Compétences */}
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
            Compétences (séparées par des virgules)
          </label>
          <input
            type="text"
            value={skillsInput}
            onChange={handleSkillsChange}
            placeholder="JavaScript, React, Node.js, Python..."
            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-900 dark:text-white"
          />
          {/* Aperçu des compétences */}
          {skillsInput && (
            <div className="mt-2 flex flex-wrap gap-2">
              {skillsInput.split(',').map((skill, index) => {
                const trimmedSkill = skill.trim();
                if (trimmedSkill) {
                  return (
                    <span
                      key={index}
                      className="px-2 py-1 bg-blue-100 dark:bg-blue-900/20 text-blue-800 dark:text-blue-400 text-xs rounded-full"
                    >
                      {trimmedSkill}
                    </span>
                  );
                }
                return null;
              })}
            </div>
          )}
        </div>

        {/* Ajouter une section pour les langues */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Langues
            </label>
            <button
              type="button"
              onClick={() => setProfile({
                ...profile,
                languages: [...profile.languages, { language: '', level: '', comment: '' }]
              })}
              className="flex items-center space-x-1 px-3 py-1 bg-purple-100 hover:bg-purple-200 dark:bg-purple-900/20 dark:hover:bg-purple-900/40 text-purple-700 dark:text-purple-400 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Ajouter</span>
            </button>
          </div>
          
          {profile.languages.map((lang, index) => (
            <div key={index} className="mb-4 p-4 border border-slate-200 dark:border-slate-600 rounded-lg">
              <div className="flex justify-between items-start mb-3">
                <h4 className="font-medium text-slate-900 dark:text-slate-900 dark:text-white">Langue {index + 1}</h4>
                <button
                  type="button"
                  onClick={() => setProfile({
                    ...profile,
                    languages: profile.languages.filter((_, i) => i !== index)
                  })}
                  className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  placeholder="Langue (ex: Anglais)"
                  value={lang.language || ''}
                  onChange={(e) => {
                    const newLanguages = [...profile.languages];
                    newLanguages[index] = { ...newLanguages[index], language: e.target.value };
                    setProfile({ ...profile, languages: newLanguages });
                  }}
                  className="px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-900 dark:text-white"
                />
                <select
                  value={lang.level || ''}
                  onChange={(e) => {
                    const newLanguages = [...profile.languages];
                    newLanguages[index] = { ...newLanguages[index], level: e.target.value };
                    setProfile({ ...profile, languages: newLanguages });
                  }}
                  className="px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-900 dark:text-white"
                >
                  <option value="">Niveau</option>
                  <option value="Débutant">Débutant</option>
                  <option value="Intermédiaire">Intermédiaire</option>
                  <option value="Avancé">Avancé</option>
                  <option value="Bilingue">Bilingue</option>
                  <option value="Natif">Natif</option>
                </select>
                <input
                  type="text"
                  placeholder="Commentaire (optionnel)"
                  value={lang.comment || ''}
                  onChange={(e) => {
                    const newLanguages = [...profile.languages];
                    newLanguages[index] = { ...newLanguages[index], comment: e.target.value };
                    setProfile({ ...profile, languages: newLanguages });
                  }}
                  className="px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-900 dark:text-white"
                />
              </div>
            </div>
          ))}
        </div>

        {/* Centres d'intérêt/Hobbies */}
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
            Centres d'intérêt (séparés par des virgules)
          </label>
          <input
            type="text"
            value={hobbiesInput}
            onChange={handleHobbiesChange}
            placeholder="Sport, Lecture, Musique, Voyage..."
            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-900 dark:text-white"
          />
          {/* Aperçu des centres d'intérêt */}
          {hobbiesInput && (
            <div className="mt-2 flex flex-wrap gap-2">
              {hobbiesInput.split(',').map((hobby, index) => {
                const trimmedHobby = hobby.trim();
                if (trimmedHobby) {
                  return (
                    <span
                      key={index}
                      className="px-2 py-1 bg-green-100 dark:bg-green-900/20 text-green-800 dark:text-green-400 text-xs rounded-full"
                    >
                      {trimmedHobby}
                    </span>
                  );
                }
                return null;
              })}
            </div>
          )}
        </div>

        {/* Section Formation */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Formation
            </label>
            <button
              type="button"
              onClick={() => setProfile({
                ...profile,
                education: [...profile.education, { degree: '', institution: '', year: '', description: '' }]
              })}
              className="flex items-center space-x-1 px-3 py-1 bg-green-100 hover:bg-green-200 dark:bg-green-900/20 dark:hover:bg-green-900/40 text-green-700 dark:text-green-400 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Ajouter</span>
            </button>
          </div>
          
          {profile.education.map((edu, index) => (
            <div key={index} className="mb-4 p-4 border border-slate-200 dark:border-slate-600 rounded-lg">
              <div className="flex justify-between items-start mb-3">
                <h4 className="font-medium text-slate-900 dark:text-slate-900 dark:text-white">Formation {index + 1}</h4>
                <button
                  type="button"
                  onClick={() => setProfile({
                    ...profile,
                    education: profile.education.filter((_, i) => i !== index)
                  })}
                  className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Diplôme/Formation"
                  value={edu.degree || ''}
                  onChange={(e) => {
                    const newEducation = [...profile.education];
                    newEducation[index] = { ...newEducation[index], degree: e.target.value };
                    setProfile({ ...profile, education: newEducation });
                  }}
                  className="px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  placeholder="Institution"
                  value={edu.institution || ''}
                  onChange={(e) => {
                    const newEducation = [...profile.education];
                    newEducation[index] = { ...newEducation[index], institution: e.target.value };
                    setProfile({ ...profile, education: newEducation });
                  }}
                  className="px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  placeholder="Année"
                  value={edu.year || ''}
                  onChange={(e) => {
                    const newEducation = [...profile.education];
                    newEducation[index] = { ...newEducation[index], year: e.target.value };
                    setProfile({ ...profile, education: newEducation });
                  }}
                  className="px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  placeholder="Mention/Spécialisation"
                  value={edu.description || ''}
                  onChange={(e) => {
                    const newEducation = [...profile.education];
                    newEducation[index] = { ...newEducation[index], description: e.target.value };
                    setProfile({ ...profile, education: newEducation });
                  }}
                  className="px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-900 dark:text-white"
                />
              </div>
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full flex items-center justify-center space-x-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-slate-900 dark:text-white rounded-lg transition-colors"
        >
          {loading ? (
            <>
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>Sauvegarde...</span>
            </>
          ) : (
            <>
              <Save className="w-5 h-5" />
              <span>Sauvegarder le profil</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
};

export default ProfileForm;
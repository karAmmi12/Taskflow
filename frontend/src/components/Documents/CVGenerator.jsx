import { useState } from 'react';
import { FileText, Wand2, Loader2, AlertCircle, Palette, Layout, Sparkles, Crown } from 'lucide-react';

const downloadDocument = async (documentId, filename) => {
  try {
    const response = await fetch(`/api/documents/download/${documentId}`, {
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      }
    });

    if (response.ok) {
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } else {
      throw new Error('Erreur téléchargement');
    }
  } catch (error) {
    console.error('Erreur téléchargement:', error);
    alert('❌ Erreur lors du téléchargement');
  }
};

const CVGenerator = ({ userProfile, onDocumentGenerated }) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState('modern');
  const [options, setOptions] = useState({
    color: 'blue',
    includePhoto: false,
    sections: ['experience', 'education', 'skills', 'languages']
  });

  const templates = [
    { 
      id: 'modern', 
      name: 'Moderne', 
      description: 'CV moderne avec couleurs et icônes',
      icon: Sparkles,
      preview: '🎨 Design contemporain avec sections colorées'
    },
    { 
      id: 'elegant', 
      name: 'Élégant', 
      description: 'Mise en page à deux colonnes sophistiquée',
      icon: Layout,
      preview: '📐 Deux colonnes avec typographie élégante'
    },
    { 
      id: 'creative', 
      name: 'Créatif', 
      description: 'Design créatif avec éléments graphiques',
      icon: Palette,
      preview: '🎭 Éléments visuels et couleurs vives'
    },
    { 
      id: 'executive', 
      name: 'Exécutif', 
      description: 'Style professionnel pour postes de direction',
      icon: Crown,
      preview: '👔 Design sobre et prestigieux'
    }
  ];

  const colors = [
    { name: 'blue', color: '#3B82F6', label: 'Bleu' },
    { name: 'green', color: '#10B981', label: 'Vert' },
    { name: 'red', color: '#EF4444', label: 'Rouge' },
    { name: 'purple', color: '#8B5CF6', label: 'Violet' },
    { name: 'orange', color: '#F59E0B', label: 'Orange' },
    { name: 'teal', color: '#14B8A6', label: 'Sarcelle' },
    { name: 'navy', color: '#1E40AF', label: 'Marine' },
    { name: 'indigo', color: '#6366F1', label: 'Indigo' }
  ];

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      const response = await fetch('/api/documents/cv', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          templateId: selectedTemplate,
          options: {
            ...options,
            style: selectedTemplate
          }
        })
      });

      const data = await response.json();
      
      if (response.ok) {
        await downloadDocument(data.document.id, data.document.filename);
        alert(`✅ CV ${templates.find(t => t.id === selectedTemplate)?.name} généré avec succès !`);
        if (onDocumentGenerated) {
          onDocumentGenerated();
        }
      } else {
        alert(`❌ Erreur: ${data.error}`);
      }
    } catch (error) {
      alert('❌ Erreur lors de la génération du CV');
    } finally {
      setIsGenerating(false);
    }
  };

  const selectedTemplateData = templates.find(t => t.id === selectedTemplate);

  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700">
      <div className="flex items-center space-x-3 mb-6">
        <div className="p-2 bg-blue-100 dark:bg-blue-900/20 rounded-lg">
          <FileText className="w-6 h-6 text-blue-600 dark:text-blue-400" />
        </div>
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-900 dark:text-white">
            Générateur de CV Professionnel
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Créez un CV stylé avec mise en page moderne
          </p>
        </div>
      </div>

      {/* Aperçu du template sélectionné */}
      {selectedTemplateData && (
        <div className="mb-6 p-4 bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
          <div className="flex items-center space-x-3 mb-2">
            <selectedTemplateData.icon className="w-5 h-5 text-blue-600" />
            <h3 className="font-medium text-blue-900 dark:text-blue-300">
              Template {selectedTemplateData.name} sélectionné
            </h3>
          </div>
          <p className="text-sm text-blue-700 dark:text-blue-400">
            {selectedTemplateData.preview}
          </p>
        </div>
      )}

      {/* Sélection du template */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">
          Choisir un style de CV
        </label>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {templates.map((template) => {
            const IconComponent = template.icon;
            return (
              <div
                key={template.id}
                onClick={() => setSelectedTemplate(template.id)}
                className={`p-4 border-2 rounded-lg cursor-pointer transition-all hover:shadow-md ${
                  selectedTemplate === template.id
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 shadow-md'
                    : 'border-slate-200 dark:border-slate-600 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center space-x-3 mb-2">
                  <IconComponent className={`w-5 h-5 ${
                    selectedTemplate === template.id ? 'text-blue-600' : 'text-slate-500'
                  }`} />
                  <h3 className={`font-medium ${
                    selectedTemplate === template.id 
                      ? 'text-blue-900 dark:text-blue-300' 
                      : 'text-slate-900 dark:text-white'
                  }`}>
                    {template.name}
                  </h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {template.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sélection des couleurs */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">
          Couleur du thème
        </label>
        <div className="grid grid-cols-4 md:grid-cols-8 gap-3">
          {colors.map((colorOption) => (
            <button
              key={colorOption.name}
              onClick={() => setOptions({...options, color: colorOption.name})}
              className={`relative w-12 h-12 rounded-lg border-2 transition-all hover:scale-110 ${
                options.color === colorOption.name ? 'border-slate-400 shadow-lg' : 'border-slate-200 dark:border-slate-600'
              }`}
              style={{ backgroundColor: colorOption.color }}
              title={colorOption.label}
            >
              {options.color === colorOption.name && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-3 h-3 bg-white rounded-full"></div>
                </div>
              )}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
          Couleur sélectionnée: {colors.find(c => c.name === options.color)?.label}
        </p>
      </div>

      {/* Sections à inclure */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">
          Sections à inclure dans le CV
        </label>
        <div className="grid grid-cols-2 gap-3">
          {[
            { id: 'experience', label: 'Expérience professionnelle', required: true },
            { id: 'education', label: 'Formation', required: true },
            { id: 'skills', label: 'Compétences', required: false },
            { id: 'languages', label: 'Langues', required: false },
            { id: 'hobbies', label: 'Centres d\'intérêt', required: false },
            { id: 'projects', label: 'Projets', required: false }
          ].map((section) => (
            <label key={section.id} className="flex items-center space-x-2">
              <input
                type="checkbox"
                checked={options.sections.includes(section.id)}
                onChange={(e) => {
                  if (section.required) return; // Empêcher la désélection des sections requises
                  
                  if (e.target.checked) {
                    setOptions({
                      ...options,
                      sections: [...options.sections, section.id]
                    });
                  } else {
                    setOptions({
                      ...options,
                      sections: options.sections.filter(s => s !== section.id)
                    });
                  }
                }}
                disabled={section.required}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span className={`text-sm ${
                section.required 
                  ? 'text-slate-700 dark:text-slate-300 font-medium' 
                  : 'text-slate-600 dark:text-slate-400'
              }`}>
                {section.label}
                {section.required && <span className="text-red-500 ml-1">*</span>}
              </span>
            </label>
          ))}
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
          * Sections obligatoires
        </p>
      </div>

      {/* Options avancées */}
      <div className="mb-6 p-4 bg-slate-50 dark:bg-slate-700/50 rounded-lg">
        <h4 className="font-medium text-slate-900 dark:text-slate-900 dark:text-white mb-3">Options avancées</h4>
        <div className="space-y-2">
          <label className="flex items-center space-x-2">
            <input
              type="checkbox"
              checked={options.includePhoto}
              onChange={(e) => setOptions({...options, includePhoto: e.target.checked})}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-sm text-slate-600 dark:text-slate-400">
              Réserver un espace pour photo (recommandé en France)
            </span>
          </label>
        </div>
      </div>

      {/* Aperçu des informations */}
      {userProfile && (
        <div className="mb-6 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
          <h4 className="font-medium text-green-800 dark:text-green-400 mb-2">
            ✅ Informations détectées dans votre profil
          </h4>
          <div className="grid grid-cols-2 gap-2 text-sm text-green-700 dark:text-green-500">
            <div>• Nom: {userProfile.user?.name}</div>
            <div>• Email: {userProfile.user?.email}</div>
            <div>• Expériences: {userProfile.experiences?.length || 0}</div>
            <div>• Compétences: {userProfile.skills?.length || 0}</div>
            <div>• Formation: {userProfile.education?.length || 0}</div>
            <div>• Langues: {userProfile.languages?.length || 0}</div>
          </div>
        </div>
      )}

      {/* Bouton de génération */}
      <button
        onClick={handleGenerate}
        disabled={isGenerating || !userProfile}
        className="w-full flex items-center justify-center space-x-2 px-6 py-4 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 disabled:from-blue-400 disabled:to-purple-400 text-slate-900 dark:text-white rounded-lg transition-all font-medium"
      >
        {isGenerating ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>Génération en cours...</span>
          </>
        ) : (
          <>
            <Wand2 className="w-5 h-5" />
            <span>Générer mon CV {selectedTemplateData?.name}</span>
          </>
        )}
      </button>

      {!userProfile && (
        <div className="mt-4 p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
          <div className="flex items-start space-x-2">
            <AlertCircle className="w-5 h-5 text-yellow-600 dark:text-yellow-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-yellow-800 dark:text-yellow-400">
                Profil requis
              </p>
              <p className="text-sm text-yellow-700 dark:text-yellow-500 mt-1">
                Complétez votre profil dans l'onglet "Mon Profil" pour générer un CV personnalisé.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CVGenerator;
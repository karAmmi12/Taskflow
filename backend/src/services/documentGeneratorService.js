const fs = require('fs').promises;
const fsExtra = require('fs-extra');
const path = require('path');
const { exec } = require('child_process');
const { promisify } = require('util');
const aiService = require('./aiService');

const execAsync = promisify(exec);

class DocumentGeneratorService {
    constructor() {
        this.storageDir = process.env.DOCUMENTS_STORAGE_PATH || './storage/documents';
        this.storagePath = path.resolve(this.storageDir);
        
        this.ensureDirectoryExists();
        console.log('📄 Service de génération initialisé avec IA Hugging Face');
    }

    async ensureDirectoryExists() {
        try {
            await fsExtra.ensureDir(this.storagePath);
        } catch (error) {
            console.error('❌ Erreur création dossier documents:', error);
        }
    }

    async testAIConnection() {
        return await aiService.testConnection();
    }

    async generateCV(userProfile, options = {}) {
        try {
            console.log('📄 Génération CV...');
            
            const latexContent = this.generateCVTemplate(userProfile, options);
            const filename = `cv_${userProfile.id}_${Date.now()}`;
            
            const result = await this.compileToPDF(latexContent, filename);
            
            return {
                success: true,
                filename: result.filename,
                path: result.path,
                latexSource: latexContent
            };
        } catch (error) {
            console.error('❌ Erreur génération CV:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async generateCoverLetter(userProfile, jobOffer, options = {}) {
        try {
            console.log('📝 Génération lettre de motivation...');
            
            let aiContent = null;
            let aiGenerated = false;

            // Tentative de génération avec IA si demandée et disponible
            if (options.useAI !== false && aiService.isEnabled) {
                console.log("SIUUUUUUUUUUUUUUUUUUUUUUUU")
                try {
                    aiContent = await aiService.generateCoverLetterContent(
                        userProfile,
                        jobOffer,
                        options.tone || 'professionnel'
                    );
                    aiGenerated = true;
                    console.log('✅ Contenu IA généré avec succès');
                } catch (error) {
                    console.log('⚠️ IA échouée, utilisation template:', error.message);
                    aiContent = null;
                }
            }

            const latexContent = this.generateCoverLetterTemplate(
                userProfile,
                jobOffer,
                options,
                aiContent
            );

            const filename = `lettre_${aiGenerated ? 'ia' : 'template'}_${userProfile.id}_${Date.now()}`;
            
            const result = await this.compileToPDF(latexContent, filename);

            return {
                success: true,
                filename: result.filename,
                path: result.path,
                latexSource: latexContent,
                aiGenerated
            };
        } catch (error) {
            console.error('❌ Erreur génération lettre:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    generateCVTemplate(userProfile, options) {
        const user = userProfile.user || {};
        const { experiences = [], education = [], skills = [] } = userProfile;
        const template = options.style || 'modern';
        
        // Sélectionner le template selon le style choisi
        switch (template) {
            case 'modern':
                return this.generateModernCVTemplate(userProfile, options);
            case 'elegant':
                return this.generateElegantCVTemplate(userProfile, options);
            case 'creative':
                return this.generateCreativeCVTemplate(userProfile, options);
            case 'executive':
                return this.generateExecutiveCVTemplate(userProfile, options);
            default:
                return this.generateModernCVTemplate(userProfile, options);
        }
    }

    generateModernCVTemplate(userProfile, options) {
        const user = userProfile.user || {};
        const { experiences = [], education = [], skills = [] } = userProfile;
        const color = this.getColorCode(options.color || 'blue');

        return `\\documentclass[11pt,a4paper,sans]{moderncv}

    % Packages modernes compatibles
    \\usepackage[utf8]{inputenc}
    \\usepackage[scale=0.75]{geometry}

    % Style moderne SANS fontawesome pour éviter les conflits
    \\moderncvstyle{classic}
    \\moderncvcolor{${options.color || 'blue'}}

    % Définition des couleurs personnalisées
    \\definecolor{primary}{RGB}{${this.hexToRgb(color)}}

    % Informations personnelles
    \\name{${this.escapeLatex(user.name || 'Prénom')}}{${this.escapeLatex('')}}
    \\title{${this.escapeLatex(userProfile.summary || 'Professionnel')}}
    ${userProfile.address ? `\\address{${this.escapeLatex(userProfile.address)}}{}{}` : ''}
    ${userProfile.phone ? `\\phone[mobile]{${this.escapeLatex(userProfile.phone)}}` : ''}
    \\email{${this.escapeLatex(user.email || 'email@example.com')}}
    ${userProfile.linkedin ? `\\social[linkedin]{${this.escapeLatex(userProfile.linkedin)}}` : ''}
    ${userProfile.github ? `\\social[github]{${this.escapeLatex(userProfile.github)}}` : ''}

    \\begin{document}

    \\makecvtitle

    % Section Expérience
    \\section{Expérience Professionnelle}
    ${experiences.slice(0, 5).map(exp => `
    \\cventry{${this.escapeLatex(exp.startDate || '')}--${this.escapeLatex(exp.endDate || 'Présent')}}{${this.escapeLatex(exp.title || 'Poste')}}{${this.escapeLatex(exp.company || 'Entreprise')}}{}{}{${this.escapeLatex(exp.description || 'Description des responsabilités principales.')}}
    `).join('')}

    % Section Formation
    \\section{Formation}
    ${education.slice(0, 3).map(edu => `
    \\cventry{${this.escapeLatex(edu.year || '')}}{${this.escapeLatex(edu.degree || 'Diplôme')}}{${this.escapeLatex(edu.institution || 'Institution')}}{}{}{${this.escapeLatex(edu.description || '')}}
    `).join('')}

    % Section Compétences
    \\section{Compétences}
    ${this.formatSkillsForModernCV(skills)}

    % Section Langues si disponible
    ${userProfile.languages && userProfile.languages.length > 0 ? `
    \\section{Langues}
    ${userProfile.languages.map(lang => `
    \\cvitemwithcomment{${this.escapeLatex(lang.language || '')}}{${this.escapeLatex(lang.level || '')}}{${this.escapeLatex(lang.comment || '')}}
    `).join('')}
    ` : ''}

    % Section Centres d'intérêt si disponible
    ${userProfile.hobbies && userProfile.hobbies.length > 0 ? `
    \\section{Centres d'intérêt}
    \\cvitem{}{${userProfile.hobbies.slice(0, 6).map(hobby => this.escapeLatex(hobby)).join(' $\\bullet$ ')}}
    ` : ''}

    \\end{document}`;
    }

    generateElegantCVTemplate(userProfile, options) {
        const user = userProfile.user || {};
        const { experiences = [], education = [], skills = [] } = userProfile;
        const color = this.getColorCode(options.color || 'navy');

        return `\\documentclass[11pt,a4paper]{article}

    % Packages pour mise en page élégante SANS fontawesome
    \\usepackage[utf8]{inputenc}
    \\usepackage[margin=1cm]{geometry}
    \\usepackage{multicol}
    \\usepackage{xcolor}
    \\usepackage{enumitem}

    % Définition des couleurs
    \\definecolor{primary}{RGB}{${this.hexToRgb(color)}}
    \\definecolor{secondary}{RGB}{75,85,99}
    \\definecolor{light}{RGB}{249,250,251}

    % Commandes personnalisées
    \\newcommand{\\cvsection}[1]{%
        \\vspace{8pt}%
        {\\Large\\color{primary}\\textbf{#1}}%
        \\vspace{4pt}%
        \\hrule%
        \\vspace{8pt}%
    }

    \\newcommand{\\cventry}[6]{%
        \\textbf{#2} \\hfill {\\color{secondary}#1} \\\\
        {\\color{primary}#3} \\\\
        #6 \\\\[8pt]
    }

    \\pagestyle{empty}

    \\begin{document}

    % Header avec design moderne
    \\begin{center}
        {\\Huge\\textbf{\\color{primary}${this.escapeLatex(user.name || 'Votre Nom')}}} \\\\[8pt]
        {\\Large\\color{secondary}${this.escapeLatex(userProfile.summary || 'Professionnel')}} \\\\[12pt]
        
        \\begin{minipage}{0.3\\textwidth}
            \\centering
            Tel: ${this.escapeLatex(userProfile.phone || 'Téléphone')}
        \\end{minipage}
        \\begin{minipage}{0.3\\textwidth}
            \\centering
            Email: ${this.escapeLatex(user.email || 'email@example.com')}
        \\end{minipage}
        \\begin{minipage}{0.3\\textwidth}
            \\centering
            ${this.escapeLatex(userProfile.address || 'Adresse')}
        \\end{minipage}
    \\end{center}

    \\vspace{12pt}

    % Mise en page à deux colonnes
    \\begin{multicols}{2}

    % Colonne de gauche - Informations principales
    \\cvsection{Expérience Professionnelle}
    ${experiences.slice(0, 4).map(exp => `
    \\cventry{${this.escapeLatex(exp.startDate || '')} - ${this.escapeLatex(exp.endDate || 'Présent')}}{${this.escapeLatex(exp.title || 'Poste')}}{${this.escapeLatex(exp.company || 'Entreprise')}}{}{}{${this.escapeLatex(exp.description || 'Description des responsabilités.')}}
    `).join('')}

    \\cvsection{Formation}
    ${education.slice(0, 3).map(edu => `
    \\cventry{${this.escapeLatex(edu.year || '')}}{${this.escapeLatex(edu.degree || 'Diplôme')}}{${this.escapeLatex(edu.institution || 'Institution')}}{}{}{${this.escapeLatex(edu.description || '')}}
    `).join('')}

    \\columnbreak

    % Colonne de droite - Compétences et informations complémentaires
    \\cvsection{Compétences}
    ${this.formatSkillsForElegantCV(skills)}

    ${userProfile.languages && userProfile.languages.length > 0 ? `
    \\cvsection{Langues}
    ${userProfile.languages.map(lang => `
    \\textbf{${this.escapeLatex(lang.language || '')}} - ${this.escapeLatex(lang.level || '')} \\\\
    `).join('')}
    ` : ''}

    ${userProfile.hobbies && userProfile.hobbies.length > 0 ? `
    \\cvsection{Centres d'intérêt}
    ${userProfile.hobbies.slice(0, 6).map(hobby => `$\\bullet$ ${this.escapeLatex(hobby)}`).join(' \\\\ ')}
    ` : ''}

    ${userProfile.linkedin || userProfile.github ? `
    \\cvsection{Liens}
    ${userProfile.linkedin ? `LinkedIn: ${this.escapeLatex(userProfile.linkedin)} \\\\` : ''}
    ${userProfile.github ? `GitHub: ${this.escapeLatex(userProfile.github)} \\\\` : ''}
    ` : ''}

    \\end{multicols}

    \\end{document}`;
    }

    generateCreativeCVTemplate(userProfile, options) {
        const user = userProfile.user || {};
        const { experiences = [], education = [], skills = [] } = userProfile;
        const color = this.getColorCode(options.color || 'purple');

        return `\\documentclass[11pt,a4paper]{article}

    % Packages créatifs simplifiés
    \\usepackage[utf8]{inputenc}
    \\usepackage[margin=0.8cm]{geometry}
    \\usepackage{xcolor}
    \\usepackage{multicol}
    \\usepackage{enumitem}

    % Couleurs créatives
    \\definecolor{primary}{RGB}{${this.hexToRgb(color)}}
    \\definecolor{accent}{RGB}{243,244,246}
    \\definecolor{dark}{RGB}{31,41,55}

    % Commandes créatives simplifiées
    \\newcommand{\\creativesection}[1]{%
        \\vspace{12pt}%
        \\colorbox{accent}{\\parbox{\\textwidth}{%
            \\hspace{0.5cm}{\\Large\\color{primary}\\textbf{#1}}\\vspace{4pt}
        }}%
        \\vspace{8pt}
    }

    \\pagestyle{empty}

    \\begin{document}

    % Header créatif simple
    \\begin{center}
        \\colorbox{primary}{\\parbox{\\textwidth}{%
            \\centering\\color{white}
            {\\Huge\\textbf{${this.escapeLatex(user.name || 'Votre Nom')}}} \\\\[8pt]
            {\\Large${this.escapeLatex(userProfile.summary || 'Professionnel Créatif')}}
            \\vspace{8pt}
        }}
    \\end{center}

    \\vspace{8pt}

    % Informations de contact
    \\begin{center}
        \\colorbox{accent}{\\parbox{0.9\\textwidth}{%
            \\centering
            ${this.escapeLatex(userProfile.phone || 'Téléphone')} $\\bullet$ 
            ${this.escapeLatex(user.email || 'email@example.com')} $\\bullet$ 
            ${this.escapeLatex(userProfile.address || 'Adresse')}
            \\vspace{4pt}
        }}
    \\end{center}

    \\begin{multicols}{2}

    % Colonne principale
    \\creativesection{Expérience Professionnelle}
    ${experiences.slice(0, 4).map(exp => `
    \\textbf{\\color{primary}${this.escapeLatex(exp.title || 'Poste')}} \\\\
    {\\color{dark}${this.escapeLatex(exp.company || 'Entreprise')}} \\hfill {\\small ${this.escapeLatex(exp.startDate || '')} - ${this.escapeLatex(exp.endDate || 'Présent')}} \\\\
    ${this.escapeLatex(exp.description || 'Description des responsabilités.')} \\\\[8pt]
    `).join('')}

    \\creativesection{Formation}
    ${education.slice(0, 3).map(edu => `
    \\textbf{\\color{primary}${this.escapeLatex(edu.degree || 'Diplôme')}} \\\\
    {\\color{dark}${this.escapeLatex(edu.institution || 'Institution')}} \\hfill {\\small ${this.escapeLatex(edu.year || '')}} \\\\[6pt]
    `).join('')}

    \\columnbreak

    % Colonne compétences
    \\creativesection{Compétences}
    ${this.formatSkillsForCreativeCV(skills)}

    ${userProfile.languages && userProfile.languages.length > 0 ? `
    \\creativesection{Langues}
    ${userProfile.languages.map(lang => `
    \\textbf{\\color{primary}${this.escapeLatex(lang.language || '')}} - ${this.escapeLatex(lang.level || '')} \\\\
    `).join('')}
    ` : ''}

    ${userProfile.hobbies && userProfile.hobbies.length > 0 ? `
    \\creativesection{Passions}
    ${userProfile.hobbies.slice(0, 5).map(hobby => `$\\bullet$ ${this.escapeLatex(hobby)}`).join(' \\\\ ')}
    ` : ''}

    \\end{multicols}

    \\end{document}`;
    }
    generateExecutiveCVTemplate(userProfile, options) {
        const user = userProfile.user || {};
        const { experiences = [], education = [], skills = [] } = userProfile;

        return `\\documentclass[11pt,a4paper]{article}

% Packages exécutif
\\usepackage[utf8]{inputenc}
\\usepackage[margin=2cm]{geometry}
\\usepackage{xcolor}
\\usepackage{fontspec}
\\usepackage{enumitem}
\\usepackage{array}
\\usepackage{booktabs}

% Couleurs professionnelles
\\definecolor{executive}{HTML}{1E3A8A}
\\definecolor{gold}{HTML}{D97706}
\\definecolor{grey}{HTML}{6B7280}

% Police exécutive
\\setmainfont{Times New Roman}

% Commandes exécutives
\\newcommand{\\execheader}[2]{%
    \\begin{center}
        {\\huge\\textbf{\\color{executive}#1}} \\\\[4pt]
        {\\Large\\color{grey}#2} \\\\[8pt]
        \\rule{\\textwidth}{1pt}
    \\end{center}
}

\\newcommand{\\execsection}[1]{%
    \\vspace{16pt}
    {\\Large\\color{executive}\\textbf{#1}}
    \\vspace{8pt}
    \\hrule
    \\vspace{12pt}
}

\\pagestyle{empty}

\\begin{document}

% Header exécutif
\\execheader{${this.escapeLatex(user.name || 'Nom Exécutif')}}{${this.escapeLatex(userProfile.summary || 'Leader Exécutif')}}

% Informations de contact en tableau
\\begin{center}
\\begin{tabular}{ccc}
    \\textbf{Téléphone} & \\textbf{Email} & \\textbf{Adresse} \\\\
    ${this.escapeLatex(userProfile.phone || 'Téléphone')} & ${this.escapeLatex(user.email || 'email@example.com')} & ${this.escapeLatex(userProfile.address || 'Adresse')} \\\\
\\end{tabular}
\\end{center}

\\execsection{Expérience Dirigeante}
${experiences.slice(0, 5).map(exp => `
\\textbf{\\large ${this.escapeLatex(exp.title || 'Poste Exécutif')}} \\\\
\\textbf{${this.escapeLatex(exp.company || 'Organisation')}} \\hfill \\textit{${this.escapeLatex(exp.startDate || '')} - ${this.escapeLatex(exp.endDate || 'Présent')}} \\\\
${this.escapeLatex(exp.description || 'Réalisations et responsabilités stratégiques.')} \\\\[12pt]
`).join('')}

\\execsection{Formation Supérieure}
${education.slice(0, 3).map(edu => `
\\textbf{${this.escapeLatex(edu.degree || 'Diplôme Supérieur')}} - ${this.escapeLatex(edu.institution || 'Institution Prestigieuse')} \\hfill \\textit{${this.escapeLatex(edu.year || '')}} \\\\[8pt]
`).join('')}

\\execsection{Expertise Stratégique}
${this.formatSkillsForExecutiveCV(skills)}

${userProfile.languages && userProfile.languages.length > 0 ? `
\\execsection{Compétences Linguistiques}
${userProfile.languages.map(lang => `
\\textbf{${this.escapeLatex(lang.language || '')}} - ${this.escapeLatex(lang.level || '')} \\\\
`).join('')}
` : ''}

\\end{document}`;
    }

    // Fonctions utilitaires pour les couleurs
    getColorCode(colorName) {
        const colors = {
            blue: '3B82F6',
            green: '10B981',
            red: 'EF4444',
            purple: '8B5CF6',
            orange: 'F59E0B',
            teal: '14B8A6',
            navy: '1E40AF',
            indigo: '6366F1'
        };
        return colors[colorName] || colors.blue;
    }

    getAccentColor(primaryColor) {
        const accents = {
            '3B82F6': 'DBEAFE', // blue -> light blue
            '10B981': 'D1FAE5', // green -> light green
            'EF4444': 'FEE2E2', // red -> light red
            '8B5CF6': 'EDE9FE', // purple -> light purple
            'F59E0B': 'FEF3C7', // orange -> light orange
            '14B8A6': 'CCFBF1'  // teal -> light teal
        };
        return accents[primaryColor] || 'F3F4F6';
    }

    // Formatage des compétences pour différents templates
    formatSkillsForModernCV(skills) {
        if (!skills.length) return '';
        return skills.slice(0, 15).map((skill, index) => {
            const level = this.getRandomSkillLevel();
            return `\\cvitem{${this.escapeLatex(skill)}}{${level}}`;
        }).join('\n');
    }

    formatSkillsForElegantCV(skills) {
        if (!skills.length) return '';
        return skills.slice(0, 12).map(skill => 
            `\\textbullet\\ \\textbf{${this.escapeLatex(skill)}} \\\\`
        ).join('');
    }

    formatSkillsForCreativeCV(skills) {
        if (!skills.length) return '';
        return skills.slice(0, 10).map(skill => 
            `\\textbf{\\color{primary}${this.escapeLatex(skill)}} \\\\`
        ).join('');
    }

    formatSkillsForExecutiveCV(skills) {
        if (!skills.length) return '';
        const chunks = [];
        for (let i = 0; i < skills.length && i < 12; i += 3) {
            chunks.push(skills.slice(i, i + 3).map(skill => this.escapeLatex(skill)).join(' \\textbullet\\ '));
        }
        return chunks.join(' \\\\ ');
    }

    getRandomSkillLevel() {
        const levels = ['\\textbullet\\textbullet\\textbullet\\textbullet\\textbullet', 
                       '\\textbullet\\textbullet\\textbullet\\textbullet', 
                       '\\textbullet\\textbullet\\textbullet'];
        return levels[Math.floor(Math.random() * levels.length)];
    }

    // Mise à jour de la fonction getAvailableTemplates
    getAvailableTemplates() {
        return [
            { id: 'modern', name: 'Moderne', description: 'CV moderne avec couleurs et icônes' },
            { id: 'elegant', name: 'Élégant', description: 'Mise en page à deux colonnes sophistiquée' },
            { id: 'creative', name: 'Créatif', description: 'Design créatif avec éléments graphiques' },
            { id: 'executive', name: 'Exécutif', description: 'Style professionnel pour postes de direction' }
        ];
    }
    
generateCoverLetterTemplate(userProfile, jobOffer, options, aiContent) {
    const user = userProfile.user || {};
    
    const motivationContent = aiContent || 
        `Fort(e) de mon expérience et de mes compétences, je suis convaincu(e) que mon profil correspond parfaitement aux exigences du poste de ${jobOffer.title}. Je serais ravi(e) de pouvoir contribuer au succès de ${jobOffer.company} et d'apporter ma motivation à votre équipe dynamique.`;

    // Template LaTeX minimaliste compatible
    return `\\documentclass[12pt,a4paper]{article}
\\usepackage[utf8]{inputenc}
\\usepackage[margin=2.5cm]{geometry}
\\pagestyle{empty}

\\begin{document}

\\textbf{${this.escapeLatex(user.name || 'Votre Nom')}}\\\\
${this.escapeLatex(userProfile.address || 'Votre Adresse')}\\\\
${this.escapeLatex(userProfile.phone || 'Téléphone')}\\\\
${this.escapeLatex(user.email || 'Email')}

\\vspace{1cm}

\\textbf{${this.escapeLatex(jobOffer.company)}}\\\\
Service Ressources Humaines

\\vspace{1cm}

\\textbf{Objet :} Candidature pour le poste de ${this.escapeLatex(jobOffer.title)}

\\vspace{0.5cm}

Madame, Monsieur,

\\vspace{0.5cm}

${this.escapeLatex(motivationContent)}

\\vspace{0.5cm}

Dans l'attente de votre retour, je vous prie d'agréer, Madame, Monsieur, l'expression de mes salutations distinguées.

\\vspace{1cm}

${this.escapeLatex(user.name || 'Votre Nom')}

\\end{document}`;
    }
    escapeLatex(text) {
        if (!text) return '';
        return text.toString()
            .replace(/\\/g, '\\textbackslash{}')
            .replace(/\{/g, '\\{')
            .replace(/\}/g, '\\}')
            .replace(/\$/g, '\\$')
            .replace(/&/g, '\\&')
            .replace(/%/g, '\\%')
            .replace(/#/g, '\\#')
            .replace(/\^/g, '\\textasciicircum{}')
            .replace(/_/g, '\\_')
            .replace(/~/g, '\\textasciitilde{}')
            .replace(/'/g, "'");
    }

    async compileToPDF(latexContent, filename) {
        const tempDir = path.join(this.storagePath, 'temp');
        await fsExtra.ensureDir(tempDir);
        
        const texFile = path.join(tempDir, `${filename}.tex`);
        const pdfFile = path.join(this.storagePath, `${filename}.pdf`);
        
        try {
            // Écrire le fichier LaTeX
            await fs.writeFile(texFile, latexContent, 'utf8');
            console.log(`📝 Fichier LaTeX créé: ${texFile}`);
            
            // Variables d'environnement LaTeX minimales
            const env = {
                ...process.env,
                TEXMFCACHE: '/app/texmf-cache',
                PATH: process.env.PATH
            };
            
            // Une seule commande simple et fiable
            const command = `pdflatex -interaction=nonstopmode -halt-on-error -output-directory="${this.storagePath}" "${texFile}"`;
            
            console.log(`🔄 Compilation LaTeX: ${command}`);
            
            try {
                const result = await execAsync(command, { 
                    timeout: 60000, // 60 secondes
                    env,
                    cwd: this.storagePath
                });
                
                console.log(`📋 Sortie LaTeX: ${result.stdout?.substring(0, 200)}...`);
                
                // Vérifier que le PDF existe et n'est pas vide
                const pdfExists = await fs.access(pdfFile).then(() => true).catch(() => false);
                if (pdfExists) {
                    const stats = await fs.stat(pdfFile);
                    if (stats.size > 500) { // PDF doit faire au moins 500 bytes
                        console.log(`✅ PDF généré avec succès (${Math.round(stats.size/1024)}KB)`);
                        await this.cleanTempFiles(filename);
                        return {
                            filename: `${filename}.pdf`,
                            path: pdfFile
                        };
                    } else {
                        throw new Error(`PDF généré trop petit (${stats.size} bytes)`);
                    }
                } else {
                    throw new Error('Fichier PDF non créé');
                }
                
            } catch (compilationError) {
                console.error(`❌ Erreur compilation: ${compilationError.message}`);
                
                // Essayer de lire les logs pour plus d'infos
                try {
                    const logFile = path.join(this.storagePath, `${filename}.log`);
                    const logExists = await fs.access(logFile).then(() => true).catch(() => false);
                    if (logExists) {
                        const logContent = await fs.readFile(logFile, 'utf8');
                        const errorLines = logContent.split('\n').filter(line => 
                            line.includes('Error') || line.includes('Emergency stop') || line.includes('!')
                        ).slice(0, 3);
                        
                        console.log('📋 Erreurs LaTeX détectées:');
                        errorLines.forEach(line => console.log(`   ${line}`));
                    }
                } catch (logError) {
                    console.log('⚠️ Impossible de lire le log LaTeX');
                }
                
                throw new Error(`Compilation LaTeX échouée: ${compilationError.message}`);
            }
            
        } catch (error) {
            await this.cleanTempFiles(filename);
            throw new Error(`Erreur génération PDF: ${error.message}`);
        }
    }

    async cleanTempFiles(filename) {
        const extensions = ['.aux', '.log', '.tex', '.out', '.fls', '.fdb_latexmk', '.dvi', '.synctex.gz'];
        
        // Nettoyer dans le dossier principal
        for (const ext of extensions) {
            try {
                const file = path.join(this.storagePath, `${filename}${ext}`);
                await fs.unlink(file);
            } catch (error) {
                // Ignorer les erreurs de nettoyage
            }
        }
        
        // Nettoyer le dossier temp
        try {
            const tempDir = path.join(this.storagePath, 'temp');
            await fsExtra.remove(tempDir);
        } catch (error) {
            // Ignorer
        }
        
        // Nettoyer les fichiers de polices problématiques
        try {
            const fontFiles = ['*.600gf', '*.tfm', '*.pk', 'missfont.log'];
            for (const pattern of fontFiles) {
                const files = await fsExtra.glob(path.join(this.storagePath, pattern));
                for (const file of files) {
                    await fs.unlink(file).catch(() => {});
                }
            }
        } catch (error) {
            // Ignorer
        }
    }

    hexToRgb(hex) {
        // Supprimer le # si présent
        hex = hex.replace('#', '');
        
        // Convertir en RGB
        const r = parseInt(hex.substr(0, 2), 16);
        const g = parseInt(hex.substr(2, 2), 16);
        const b = parseInt(hex.substr(4, 2), 16);
        
        return `${r},${g},${b}`;
    }
}

module.exports = new DocumentGeneratorService();
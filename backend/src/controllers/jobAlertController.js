import { prisma } from '../prisma.ts';
import { InputError, boolean, oneOf, optionalText, readInput, requiredText, textList } from '../input.ts';

const fields = {
    title: requiredText("Le titre de l'alerte est requis"),
    keywords: textList('Au moins un mot-clé est requis'),
    location: optionalText,
    company: optionalText,
    salary: optionalText,
    contract: optionalText,
    frequency: oneOf('Fréquence', ['daily', 'weekly']),
    active: boolean
};

// Récupérer toutes les alertes
const getJobAlerts = async (req, res) => {
    try {
        const { active, search } = req.query;
        
        const filters = {
            userId: req.userId
        };
        
        if (active !== undefined) {
            filters.active = active === 'true';
        }
        if (typeof search === 'string' && search.trim()) {
            const text = search.trim();
            filters.OR = [
                { title: { contains: text, mode: 'insensitive' } },
                { location: { contains: text, mode: 'insensitive' } },
                { keywords: { has: text } }
            ];
        }

        const jobAlerts = await prisma.jobAlert.findMany({
            where: filters,
            orderBy: { createdAt: 'desc' }
        });

        res.json({
            jobAlerts,
            count: jobAlerts.length
        });
    } catch (error) {
        console.error("Erreur lors de la récupération des alertes :", error);
        res.status(500).json({ error: "Erreur lors de la récupération des alertes" });
    }
};

// Créer une nouvelle alerte
const createJobAlert = async (req, res) => {
    try {
        const jobAlert = await prisma.jobAlert.create({
            data: { ...readInput(fields, req.body, ['title', 'keywords']), userId: req.userId }
        });

        res.status(201).json({
            message: 'Alerte créée avec succès',
            jobAlert
        });
    } catch (error) {
        if (error instanceof InputError) return res.status(400).json({ error: error.message });
        console.error("Erreur lors de la création de l'alerte :", error);
        res.status(500).json({ error: "Erreur lors de la création de l'alerte" });
    }
};

// Mettre à jour une alerte
const updateJobAlert = async (req, res) => {
    try {
        const { id } = req.params;

        // Vérifier que l'alerte existe et appartient à l'utilisateur
        const existingAlert = await prisma.jobAlert.findFirst({
            where: {
                id,
                userId: req.userId
            }
        });

        if (!existingAlert) {
            return res.status(404).json({
                error: "Alerte non trouvée"
            });
        }

        const updatedAlert = await prisma.jobAlert.update({
            where: { id },
            data: readInput(fields, req.body)
        });

        res.json({
            message: "Alerte mise à jour avec succès",
            jobAlert: updatedAlert
        });
    } catch (error) {
        if (error instanceof InputError) return res.status(400).json({ error: error.message });
        console.error("Erreur lors de la mise à jour de l'alerte :", error);
        res.status(500).json({ error: "Erreur lors de la mise à jour de l'alerte" });
    }
};

// Supprimer une alerte
const deleteJobAlert = async (req, res) => {
    try {
        const { id } = req.params;

        const existingAlert = await prisma.jobAlert.findFirst({
            where: {
                id,
                userId: req.userId
            }
        });

        if (!existingAlert) {
            return res.status(404).json({
                error: "Alerte non trouvée"
            });
        }

        await prisma.jobAlert.delete({
            where: { id }
        });

        res.json({
            message: "Alerte supprimée avec succès"
        });
    } catch (error) {
        console.error("Erreur lors de la suppression de l'alerte :", error);
        res.status(500).json({ error: "Erreur lors de la suppression de l'alerte" });
    }
};

// Statistiques des alertes
const getJobAlertStats = async (req, res) => {
    try {
        const stats = await prisma.jobAlert.groupBy({
            by: ['active'],
            where: {
                userId: req.userId
            },
            _count: true
        });

        const formattedStats = {
            active: 0,
            inactive: 0,
            total: 0
        };

        stats.forEach(stat => {
            if (stat.active) {
                formattedStats.active = stat._count;
            } else {
                formattedStats.inactive = stat._count;
            }
            formattedStats.total += stat._count;
        });

        res.json({ stats: formattedStats });
    } catch (error) {
        console.error("Erreur lors de la récupération des statistiques :", error);
        res.status(500).json({ error: "Erreur lors de la récupération des statistiques" });
    }
};

export {
    getJobAlerts,
    createJobAlert,
    updateJobAlert,
    deleteJobAlert,
    getJobAlertStats,

};

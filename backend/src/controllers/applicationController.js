import { prisma } from '../prisma.ts';
import {
    InputError, oneOf, optionalDate, optionalText, readInput, requiredDate, requiredText
} from '../input.ts';

const fields = {
    title: requiredText('Le titre du poste est requis'),
    company: requiredText("Le nom de l'entreprise est requis"),
    type: oneOf('Type', ['stage', 'emploi']),
    status: oneOf('Statut', ['applied', 'interview', 'rejected', 'accepted']),
    applicationDate: requiredDate,
    interviewDate: optionalDate,
    followUpDate: optionalDate,
    notes: optionalText,
    contactName: optionalText,
    contactEmail: optionalText,
    contactPhone: optionalText,
    jobUrl: optionalText,
    salary: optionalText,
    location: optionalText
};

// Récupérer toutes les candidatures
const getApplications = async (req, res) => {
    try {
        const { status, type, search } = req.query;
        
        const filters = {
            userId: req.userId
        };
        
        if (status) {
            filters.status = status;
        }
        if (type) {
            filters.type = type;
        }
        if (search) {
            filters.OR = [
                { title: { contains: search, mode: 'insensitive' } },
                { company: { contains: search, mode: 'insensitive' } }
            ];
        }

        const applications = await prisma.application.findMany({
            where: filters,
            orderBy: { applicationDate: 'desc' }
        });

        res.json({
            applications,
            count: applications.length
        });
    } catch (error) {
        console.error("Erreur lors de la récupération des candidatures :", error);
        res.status(500).json({ error: "Erreur lors de la récupération des candidatures" });
    }
};

// Créer une nouvelle candidature
const createApplication = async (req, res) => {
    try {
        const application = await prisma.application.create({
            data: { ...readInput(fields, req.body, ['title', 'company', 'type']), userId: req.userId }
        });

        res.status(201).json({
            message: 'Candidature créée avec succès',
            application
        });
    } catch (error) {
        if (error instanceof InputError) return res.status(400).json({ error: error.message });
        console.error("Erreur lors de la création de la candidature :", error);
        res.status(500).json({ error: "Erreur lors de la création de la candidature" });
    }
};

// Mettre à jour une candidature
const updateApplication = async (req, res) => {
    try {
        const { id } = req.params;

        // Vérifier que la candidature existe et appartient à l'utilisateur
        const existingApplication = await prisma.application.findFirst({
            where: {
                id,
                userId: req.userId
            }
        });

        if (!existingApplication) {
            return res.status(404).json({
                error: "Candidature non trouvée"
            });
        }

        const application = await prisma.application.update({
            where: { id },
            data: readInput(fields, req.body)
        });

        res.json({
            message: "Candidature mise à jour avec succès",
            application
        });
    } catch (error) {
        if (error instanceof InputError) return res.status(400).json({ error: error.message });
        console.error("Erreur lors de la mise à jour de la candidature :", error);
        res.status(500).json({ error: "Erreur lors de la mise à jour de la candidature" });
    }
};

// Supprimer une candidature
const deleteApplication = async (req, res) => {
    try {
        const { id } = req.params;

        const existingApplication = await prisma.application.findFirst({
            where: {
                id,
                userId: req.userId
            }
        });

        if (!existingApplication) {
            return res.status(404).json({
                error: "Candidature non trouvée"
            });
        }

        await prisma.application.delete({
            where: { id }
        });

        res.json({
            message: "Candidature supprimée avec succès"
        });
    } catch (error) {
        console.error("Erreur lors de la suppression de la candidature :", error);
        res.status(500).json({ error: "Erreur lors de la suppression de la candidature" });
    }
};

// Statistiques des candidatures
const getApplicationStats = async (req, res) => {
    try {
        const stats = await prisma.application.groupBy({
            by: ['status'],
            where: {
                userId: req.userId
            },
            _count: true
        });

        const typeStats = await prisma.application.groupBy({
            by: ['type'],
            where: {
                userId: req.userId
            },
            _count: true
        });

        const formattedStats = {
            applied: 0,
            interview: 0,
            rejected: 0,
            accepted: 0,
            total: 0,
            stage: 0,
            emploi: 0
        };

        stats.forEach(stat => {
            formattedStats[stat.status] = stat._count;
            formattedStats.total += stat._count;
        });

        typeStats.forEach(stat => {
            formattedStats[stat.type] = stat._count;
        });

        res.json({ stats: formattedStats });
    } catch (error) {
        console.error("Erreur lors de la récupération des statistiques :", error);
        res.status(500).json({ error: "Erreur lors de la récupération des statistiques" });
    }
};

export {
    getApplications,
    createApplication,
    updateApplication,
    deleteApplication,
    getApplicationStats
};

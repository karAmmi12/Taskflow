import { choiceInclude, choiceOf, pursueOffer, releaseOffer } from '../candidature.ts';
import { InputError } from '../input.ts';
import { prisma } from '../prisma.ts';
import { collectOffers, getSources } from '../offers/collect.ts';

// Ce que l'utilisateur a décidé se lit sur la candidature liée à l'offre.
const withChoice = (offer) => {
    const { application, ...rest } = offer;
    const choice = choiceOf(offer);
    return { ...rest, isSaved: choice === 'kept', isApplied: choice === 'sent' };
};

// Récupérer les offres d'emploi de l'utilisateur
const getJobOffers = async (req, res) => {
    try {
        const { alertId, source, isRead, isSaved, minScore, search } = req.query;
        const limit = Math.min(Math.max(parseInt(req.query.limit) || 50, 1), 200);
        
        const filters = {
            userId: req.userId,
            dismissedAt: null
        };
        
        if (typeof search === 'string' && search.trim()) {
            const contains = { contains: search.trim(), mode: 'insensitive' };
            filters.OR = [{ title: contains }, { company: contains }, { location: contains }];
        }
        if (alertId) filters.alertId = alertId;
        if (source) filters.source = source;
        if (isRead !== undefined) filters.isRead = isRead === 'true';
        if (isSaved !== undefined) filters.applicationId = isSaved === 'true' ? { not: null } : null;
        if (minScore) filters.matchScore = { gte: parseInt(minScore) };

        const offers = await prisma.jobOffer.findMany({
            where: filters,
            include: {
                alert: { select: { title: true } },
                ...choiceInclude
            },
            orderBy: [
                { matchScore: 'desc' },
                { publishedAt: 'desc' }
            ],
            take: limit
        });

        const total = await prisma.jobOffer.count({ where: filters });

        res.json({
            total,
            offers: offers.map(offer => ({
                ...withChoice(offer),
                alertTitle: offer.alert.title
            })),
            count: offers.length
        });
    } catch (error) {
        console.error("Erreur récupération offres :", error);
        res.status(500).json({ error: "Erreur lors de la récupération des offres" });
    }
};

// Marquer une offre comme lue/sauvegardée/candidature envoyée
const updateJobOfferStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { isRead, isSaved, isApplied, isDismissed } = req.body;

        const offer = await prisma.jobOffer.findFirst({
            where: { id, userId: req.userId }
        });

        if (!offer) {
            return res.status(404).json({ error: "Offre non trouvée" });
        }

        if (isApplied === true) await pursueOffer(req.userId, id, 'sent');
        else if (isSaved === true) await pursueOffer(req.userId, id, 'spotted');
        else if (isApplied === false || isSaved === false) await releaseOffer(req.userId, id);

        const updatedOffer = await prisma.jobOffer.update({
            where: { id },
            data: {
                isRead: typeof isRead === 'boolean' ? isRead : undefined,
                dismissedAt: typeof isDismissed === 'boolean' ? (isDismissed ? new Date() : null) : undefined
            },
            include: choiceInclude
        });

        res.json({
            message: "Statut mis à jour avec succès",
            offer: withChoice(updatedOffer)
        });
    } catch (error) {
        if (error instanceof InputError) return res.status(error.status).json({ error: error.message });
        console.error("Erreur mise à jour offre :", error);
        res.status(500).json({ error: "Erreur lors de la mise à jour" });
    }
};

// Traiter manuellement une alerte
const processAlert = async (req, res) => {
    try {
        const { alertId } = req.params;
        
        // Vérifier que l'alerte appartient à l'utilisateur
        const alert = await prisma.jobAlert.findFirst({
            where: { id: alertId, userId: req.userId }
        });

        if (!alert) {
            return res.status(404).json({ error: "Alerte non trouvée" });
        }

        const result = await collectOffers(alert);
        
        res.json({
            message: "Traitement terminé",
            result
        });
    } catch (error) {
        console.error("Erreur traitement alerte :", error);
        res.status(500).json({ error: "Erreur lors du traitement" });
    }
};

// Statistiques des offres
const getOfferStats = async (req, res) => {
    try {
        const userId = req.userId;

        // Statistiques par source
        const stats = await prisma.jobOffer.groupBy({
            by: ['source'],
            where: { userId, dismissedAt: null },
            _count: { _all: true },
            _avg: { matchScore: true }
        });

        // Compter les totaux
        const totalCount = await prisma.jobOffer.count({
            where: { userId, dismissedAt: null }
        });

        // Compter les offres lues
        const readCount = await prisma.jobOffer.count({
            where: { 
                userId,
                dismissedAt: null,
                isRead: true 
            }
        });

        // Offres gardées et candidatures envoyées
        const chosen = await prisma.jobOffer.findMany({
            where: { userId, dismissedAt: null, applicationId: { not: null } },
            select: choiceInclude
        });
        const appliedCount = chosen.filter(offer => choiceOf(offer) === 'sent').length;
        const savedCount = chosen.length - appliedCount;

        // Compter les offres récentes (7 derniers jours)
        const recentOffers = await prisma.jobOffer.count({
            where: {
                userId,
                dismissedAt: null,
                createdAt: {
                    gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // 7 jours
                }
            }
        });

        res.json({
            stats: {
                total: totalCount,
                read: readCount,
                saved: savedCount,
                applied: appliedCount,
                recentOffers,
                bySource: stats.map(s => ({
                    source: s.source,
                    count: s._count._all,
                    avgScore: Math.round(s._avg.matchScore || 0)
                })),
                sources: getSources().map(source => source.name)
            }
        });
    } catch (error) {
        console.error("Erreur récupération statistiques :", error);
        res.status(500).json({ error: "Erreur lors de la récupération des statistiques" });
    }
};

// Supprimer une offre
const deleteJobOffer = async (req, res) => {
    try {
        const { id } = req.params;

        const offer = await prisma.jobOffer.findFirst({
            where: { id, userId: req.userId }
        });

        if (!offer) {
            return res.status(404).json({ error: "Offre non trouvée" });
        }

        // Écartée et non effacée : la prochaine collecte la ferait revenir.
        await prisma.jobOffer.update({
            where: { id },
            data: { dismissedAt: new Date() }
        });

        res.json({ message: "Offre supprimée avec succès" });
    } catch (error) {
        console.error("Erreur suppression offre :", error);
        res.status(500).json({ error: "Erreur lors de la suppression" });
    }
};



export {
    getJobOffers,
    updateJobOfferStatus,
    processAlert,
    getOfferStats,
    deleteJobOffer
};

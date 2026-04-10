const express = require('express');
const router = express.Router();
const GasLinkAIService = require('./ai-service');

const aiService = new GasLinkAIService();

// Analyze distributor responses for best deals
router.post('/analyze-responses', async (req, res) => {
    try {
        const { responses, customerLocation } = req.body;
        
        if (!responses || !Array.isArray(responses)) {
            return res.status(400).json({ error: 'Responses array is required' });
        }

        // Get current government prices
        const governmentPrices = await aiService.getGovernmentGasPrices();
        
        // Analyze responses with AI
        const analysis = await aiService.analyzeDistributorResponses(
            responses, 
            governmentPrices.prices, 
            customerLocation || 'Dhaka, Bangladesh'
        );

        res.json({ success: true, analysis });
    } catch (error) {
        console.error('Error analyzing responses:', error);
        res.status(500).json({ error: 'Failed to analyze responses' });
    }
});

// Get current government gas prices
router.get('/government-prices', async (req, res) => {
    try {
        const prices = await aiService.getGovernmentGasPrices();
        res.json({ success: true, prices });
    } catch (error) {
        console.error('Error getting government prices:', error);
        res.status(500).json({ error: 'Failed to get government prices' });
    }
});

// Get delivery recommendations
router.post('/delivery-recommendations', async (req, res) => {
    try {
        const { customerLocation, distributorLocation, timeOfDay } = req.body;
        
        if (!customerLocation || !distributorLocation) {
            return res.status(400).json({ error: 'Customer and distributor locations are required' });
        }

        const recommendations = await aiService.getDeliveryRecommendations(
            customerLocation,
            distributorLocation,
            timeOfDay || new Date().getHours() + ':00'
        );

        res.json({ success: true, recommendations });
    } catch (error) {
        console.error('Error getting delivery recommendations:', error);
        res.status(500).json({ error: 'Failed to get delivery recommendations' });
    }
});

// Get price comparison for specific cylinder
router.get('/price-comparison/:company/:weight', async (req, res) => {
    try {
        const { company, weight } = req.params;
        
        const governmentPrices = await aiService.getGovernmentGasPrices();
        const officialPrice = governmentPrices.prices.find(p => 
            p.company.toLowerCase().includes(company.toLowerCase()) && 
            p.weight === weight
        );

        if (!officialPrice) {
            return res.status(404).json({ error: 'Price not found for specified company and weight' });
        }

        res.json({ 
            success: true, 
            official_price: officialPrice,
            last_updated: governmentPrices.last_updated,
            source: governmentPrices.source
        });
    } catch (error) {
        console.error('Error getting price comparison:', error);
        res.status(500).json({ error: 'Failed to get price comparison' });
    }
});

// AI-powered market insights
router.get('/market-insights', async (req, res) => {
    try {
        const insights = await aiService.getMarketInsights();
        res.json({ success: true, insights });
    } catch (error) {
        console.error('Error getting market insights:', error);
        res.status(500).json({ error: 'Failed to get market insights' });
    }
});

module.exports = router;

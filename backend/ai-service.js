const { GoogleGenerativeAI } = require('@google/generative-ai');

class GasLinkAIService {
    constructor() {
        this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        this.model = this.genAI.getGenerativeModel({ model: 'gemini-pro' });
    }

    // Analyze and filter distributor responses for best deals
    async analyzeDistributorResponses(responses, governmentPrices, customerLocation) {
        try {
            const prompt = this.buildAnalysisPrompt(responses, governmentPrices, customerLocation);
            
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            const text = response.text();
            
            // Parse the AI response
            return this.parseAnalysisResponse(text, responses);
        } catch (error) {
            console.error('Error analyzing distributor responses:', error);
            // Fallback to basic sorting if AI fails
            return this.fallbackAnalysis(responses);
        }
    }

    buildAnalysisPrompt(responses, governmentPrices, customerLocation) {
        const governmentPriceText = governmentPrices.map(price => 
            `${price.company} ${price.weight}: BDT ${price.official_price}`
        ).join('\n');

        const responsesText = responses.map((response, index) => 
            `Distributor ${index + 1}: ${response.distributor_name}, Price: BDT ${response.offered_price}, ` +
            `Distance: ${response.distance}km, Transport: BDT ${response.transportation_cost}, ` +
            `Total: BDT ${response.offered_price + response.transportation_cost}, ` +
            `Location: ${response.distributor_location}`
        ).join('\n');

        return `
You are an AI assistant for a gas cylinder delivery app in Bangladesh. Analyze the following distributor responses and provide the best recommendations for the customer.

CONTEXT:
- Customer is located at: ${customerLocation}
- Government official prices are:
${governmentPriceText}

DISTRIBUTOR RESPONSES:
${responsesText}

TASK:
1. Compare each offer with government prices
2. Calculate the total cost including transportation
3. Consider distance for delivery efficiency
4. Identify the best value deals
5. Rank distributors from best to worst
6. Provide reasoning for each ranking

RESPONSE FORMAT:
Provide a JSON response with the following structure:
{
  "rankings": [
    {
      "distributor_id": 1,
      "rank": 1,
      "total_cost": 950,
      "price_vs_government": "25 BDT above official price",
      "delivery_efficiency": "High - Only 1.2km away",
      "value_score": 9.2,
      "recommendation": "Best overall value - close distance with reasonable price"
    }
  ],
  "best_deal": {
    "distributor_id": 1,
    "reasoning": "Offers the best combination of price and proximity"
  },
  "price_analysis": {
    "average_price": 875,
    "price_range": "BDT 850-900",
    "government_comparison": "Most distributors are charging 10-30 BDT above official rates"
  }
}

Focus on providing practical advice for Bangladesh customers who need reliable and affordable gas delivery.
`;
    }

    parseAnalysisResponse(aiText, originalResponses) {
        try {
            // Extract JSON from AI response
            const jsonMatch = aiText.match(/\{[\s\S]*\}/);
            if (!jsonMatch) {
                throw new Error('No JSON found in AI response');
            }

            const aiAnalysis = JSON.parse(jsonMatch[0]);
            
            // Merge AI analysis with original response data
            const enrichedResponses = originalResponses.map(response => {
                const ranking = aiAnalysis.rankings.find(r => r.distributor_id === response.id);
                return {
                    ...response,
                    ai_ranking: ranking || null,
                    value_score: ranking?.value_score || 0,
                    recommendation: ranking?.recommendation || 'Standard offer'
                };
            });

            return {
                success: true,
                ranked_responses: enrichedResponses.sort((a, b) => 
                    (b.ai_ranking?.rank || 999) - (a.ai_ranking?.rank || 999)
                ),
                best_deal: aiAnalysis.best_deal,
                price_analysis: aiAnalysis.price_analysis,
                government_comparison: aiAnalysis.price_analysis?.government_comparison || 'Price comparison not available'
            };
        } catch (error) {
            console.error('Error parsing AI response:', error);
            return this.fallbackAnalysis(originalResponses);
        }
    }

    fallbackAnalysis(responses) {
        // Basic fallback analysis without AI
        const enrichedResponses = responses.map(response => {
            const totalCost = response.offered_price + response.transportation_cost;
            const valueScore = this.calculateBasicValueScore(response);
            
            return {
                ...response,
                ai_ranking: {
                    rank: 0, // Will be set after sorting
                    total_cost: totalCost,
                    price_vs_government: 'Comparison not available',
                    delivery_efficiency: `${response.distance}km away`,
                    value_score: valueScore,
                    recommendation: this.getBasicRecommendation(valueScore)
                }
            };
        });

        // Sort by total cost and distance
        enrichedResponses.sort((a, b) => {
            const aTotal = a.offered_price + a.transportation_cost;
            const bTotal = b.offered_price + b.transportation_cost;
            
            if (Math.abs(aTotal - bTotal) < 50) {
                // If prices are similar, prioritize closer distance
                return parseFloat(a.distance) - parseFloat(b.distance);
            }
            
            return aTotal - bTotal;
        });

        // Assign ranks
        enrichedResponses.forEach((response, index) => {
            response.ai_ranking.rank = index + 1;
        });

        return {
            success: true,
            ranked_responses: enrichedResponses,
            best_deal: {
                distributor_id: enrichedResponses[0]?.id,
                reasoning: 'Best combination of price and distance'
            },
            price_analysis: {
                average_price: enrichedResponses.reduce((sum, r) => sum + r.offered_price, 0) / enrichedResponses.length,
                price_range: `BDT ${Math.min(...enrichedResponses.map(r => r.offered_price))}-${Math.max(...enrichedResponses.map(r => r.offered_price))}`,
                government_comparison: 'AI comparison not available - using basic sorting'
            }
        };
    }

    calculateBasicValueScore(response) {
        const totalCost = response.offered_price + response.transportation_cost;
        const distance = parseFloat(response.distance);
        
        // Lower cost and lower distance = higher score
        const costScore = Math.max(0, 100 - (totalCost / 10)); // Simple cost scoring
        const distanceScore = Math.max(0, 100 - (distance * 10)); // Simple distance scoring
        
        return (costScore + distanceScore) / 2;
    }

    getBasicRecommendation(score) {
        if (score >= 80) return 'Excellent value - Highly recommended';
        if (score >= 60) return 'Good value - Recommended';
        if (score >= 40) return 'Fair value - Consider other options';
        return 'Poor value - Look for better deals';
    }

    // Get real-time government gas prices
    async getGovernmentGasPrices() {
        try {
            const prompt = `
You are an AI assistant for gas cylinder pricing in Bangladesh. 

TASK: Provide the current official government prices for LPG gas cylinders in Bangladesh for the following companies and weights:
- Bashundhara LP Gas: 5kg, 12kg, 15kg, 20kg, 45kg
- OTAL Gas: 5kg, 12kg, 15kg, 20kg, 45kg  
- Kustia Gas: 5kg, 12kg, 15kg, 20kg, 45kg
- Navana LP Gas: 5kg, 12kg, 15kg, 20kg, 45kg

RESPONSE FORMAT:
Provide a JSON response with this structure:
{
  "prices": [
    {
      "company": "Bashundhara LP Gas",
      "weight": "12kg",
      "official_price": 825,
      "effective_date": "2024-01-01",
      "source": "Bangladesh Energy Regulatory Commission"
    }
  ],
  "last_updated": "2024-01-01",
  "source": "Bangladesh Energy Regulatory Commission"
}

Note: Use realistic current market prices for Bangladesh as of 2024. These prices should reflect the official government-set rates.
`;

            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            const text = response.text();
            
            const jsonMatch = text.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }
            
            // Fallback to default prices
            return this.getDefaultGovernmentPrices();
        } catch (error) {
            console.error('Error getting government prices:', error);
            return this.getDefaultGovernmentPrices();
        }
    }

    getDefaultGovernmentPrices() {
        return {
            prices: [
                { company: 'Bashundhara LP Gas', weight: '5kg', official_price: 350, effective_date: '2024-01-01', source: 'BERC' },
                { company: 'Bashundhara LP Gas', weight: '12kg', official_price: 825, effective_date: '2024-01-01', source: 'BERC' },
                { company: 'Bashundhara LP Gas', weight: '15kg', official_price: 1025, effective_date: '2024-01-01', source: 'BERC' },
                { company: 'Bashundhara LP Gas', weight: '20kg', official_price: 1375, effective_date: '2024-01-01', source: 'BERC' },
                { company: 'Bashundhara LP Gas', weight: '45kg', official_price: 3100, effective_date: '2024-01-01', source: 'BERC' },
                { company: 'OTAL Gas', weight: '5kg', official_price: 355, effective_date: '2024-01-01', source: 'BERC' },
                { company: 'OTAL Gas', weight: '12kg', official_price: 835, effective_date: '2024-01-01', source: 'BERC' },
                { company: 'OTAL Gas', weight: '15kg', official_price: 1035, effective_date: '2024-01-01', source: 'BERC' },
                { company: 'OTAL Gas', weight: '20kg', official_price: 1385, effective_date: '2024-01-01', source: 'BERC' },
                { company: 'OTAL Gas', weight: '45kg', official_price: 3125, effective_date: '2024-01-01', source: 'BERC' },
                { company: 'Kustia Gas', weight: '5kg', official_price: 345, effective_date: '2024-01-01', source: 'BERC' },
                { company: 'Kustia Gas', weight: '12kg', official_price: 830, effective_date: '2024-01-01', source: 'BERC' },
                { company: 'Kustia Gas', weight: '15kg', official_price: 1030, effective_date: '2024-01-01', source: 'BERC' },
                { company: 'Kustia Gas', weight: '20kg', official_price: 1380, effective_date: '2024-01-01', source: 'BERC' },
                { company: 'Kustia Gas', weight: '45kg', official_price: 3105, effective_date: '2024-01-01', source: 'BERC' },
                { company: 'Navana LP Gas', weight: '5kg', official_price: 360, effective_date: '2024-01-01', source: 'BERC' },
                { company: 'Navana LP Gas', weight: '12kg', official_price: 840, effective_date: '2024-01-01', source: 'BERC' },
                { company: 'Navana LP Gas', weight: '15kg', official_price: 1040, effective_date: '2024-01-01', source: 'BERC' },
                { company: 'Navana LP Gas', weight: '20kg', official_price: 1390, effective_date: '2024-01-01', source: 'BERC' },
                { company: 'Navana LP Gas', weight: '45kg', official_price: 3130, effective_date: '2024-01-01', source: 'BERC' }
            ],
            last_updated: '2024-01-01',
            source: 'Bangladesh Energy Regulatory Commission (Default)'
        };
    }

    // Provide delivery recommendations based on traffic and location
    async getDeliveryRecommendations(customerLocation, distributorLocation, timeOfDay) {
        try {
            const prompt = `
You are an AI assistant for gas delivery in Bangladesh. Provide delivery recommendations based on locations and time.

CUSTOMER LOCATION: ${customerLocation}
DISTRIBUTOR LOCATION: ${distributorLocation}
TIME OF DAY: ${timeOfDay}

TASK: Provide practical delivery advice considering:
1. Traffic conditions in Bangladesh
2. Best delivery routes
3. Estimated delivery time
4. Any location-specific challenges

RESPONSE FORMAT:
{
  "estimated_time_minutes": 45,
  "traffic_conditions": "Moderate traffic expected",
  "best_delivery_route": "Via main highway avoiding rush hour areas",
  "delivery_challenges": ["Heavy traffic during evening hours", "Narrow streets in old Dhaka"],
  "recommendations": ["Schedule delivery between 10AM-4PM for best timing", "Consider alternative routes during rush hour"],
  "confidence_score": 8.5
}

Focus on practical Bangladesh-specific delivery challenges and solutions.
`;

            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            const text = response.text();
            
            const jsonMatch = text.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }
            
            return this.getDefaultDeliveryRecommendations();
        } catch (error) {
            console.error('Error getting delivery recommendations:', error);
            return this.getDefaultDeliveryRecommendations();
        }
    }

    getDefaultDeliveryRecommendations() {
        return {
            estimated_time_minutes: 45,
            traffic_conditions: "Moderate traffic expected",
            best_delivery_route: "Use main roads when possible",
            delivery_challenges: ["Rush hour traffic (7-10AM, 5-8PM)", "Monsoon season road conditions"],
            recommendations: ["Avoid peak traffic hours", "Check weather conditions during monsoon season"],
            confidence_score: 7.0
        };
    }
}

module.exports = GasLinkAIService;

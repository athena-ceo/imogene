/**
 * 
 */
package com.mothra.imogene;

import com.mothra.imogene.geneclass.*;
import com.mothra.imogene.reproducer.*;

/**
 * @author Harley Davis
 *
 */
public class TestEvolutionController extends EvolutionController {
	
	Evolution _evolution = null;

	/* (non-Javadoc)
	 * @see com.mothra.imogene.EvolutionController#initialize(com.mothra.imogene.Evolution)
	 */
	@Override
	public void initialize(Evolution evolution) {
		System.out.println("TestEvolutionController.initialize: " + evolution);
		evolution.addGeneClass("Constant", new ConstantClass(), 1);
		evolution.addGeneClass("X", new XClass(), 1);
		evolution.addGeneClass("Y", new YClass(), 1);
		evolution.addGeneClass("Add", new AddClass(), 4);
		evolution.addGeneClass("Sub", new SubClass(), 4);
		
		evolution.addReproducer(new Choose1(), 1);
		evolution.addReproducer(new Parthenogenesis(), 1);
		evolution.addReproducer(new Choose2(), 3);
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.EvolutionController#nextGenerationStart(com.mothra.imogene.Evolution)
	 */
	@Override
	public void nextGenerationStart(Evolution evolution, int gen) {
		System.out.println("**** New Generation " + gen + ": " + evolution);
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.EvolutionController#nextGenerationEnd(com.mothra.imogene.Evolution, com.mothra.imogene.Generation)
	 */
	@Override
	public void nextGenerationEnd(Evolution evolution, Generation result, int gen) {
		System.out.println("**** End of generation: " + gen + 
							": Average fitness: " + result.averageFitness() +
							": Best guy is " + result.getBestIndividual());
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.EvolutionController#nextIndividualEnd(com.mothra.imogene.Evolution, com.mothra.imogene.Generation, com.mothra.imogene.Individual)
	 */
	@Override
	public void nextIndividualEnd(Evolution e, Generation g, Individual i, int n) {
		System.out.println("Individual #:" + n + ": " + i);
	}
	
	@Override
	public void evolutionEnd(Evolution e) {
		System.out.println("++++++ Evolution over");
		System.out.println(" Best guy ever: " + e.getBestGuyEver());
		for (int i = 0; i < e.getMaxGenerations(); i++) {
			Generation g = e.getGeneration(i);
			System.out.println("Gen #" + i + ": Avg fit = " + g.averageFitness());
		}
	}
	
	@Override
	public Evolution newEvolution() {
		TestGenotypeDescriptor tgd = new TestGenotypeDescriptor();
		TestFitnessEvaluator tfe = new TestFitnessEvaluator();
		_evolution = new Evolution(tgd, 50, 10, this, tfe);
		return _evolution;
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.EvolutionController#getPopulationSize()
	 */
	@Override
	public int getPopulationSize() {
		if (_evolution == null) {
			// TODO default populations size???? Yuck.
			return 9;
		} else {
			return _evolution.getPopulationSize();
		}
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.EvolutionController#adjustFitness(int, int, int)
	 */
	@Override
	public void adjustFitness(int genIndex, int indIndex, int fitness) {
		Generation g = _evolution.getGeneration(genIndex);
		Individual i = g.getIndividual(indIndex);
		i.setFitness(fitness);
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.EvolutionController#getPhenotype(int, int)
	 */
	@Override
	public Object getPhenotype(int genIndex, int indIndex) {
		Individual ind = _evolution.getGeneration(genIndex).getIndividual(indIndex);
		return ind.toString();
	}
	
}

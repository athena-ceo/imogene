package com.mothra.imogene;

/**
 * EvolutionController - receives notifications when evolutions work - this lets the controller
 * update UI's and do other work.
 * 
 * @author D_HARLEY
 *
 */
public abstract class EvolutionController {

	/**
	 * Called when an evolution is initialized.
	 * @param evolution
	 */
	public abstract void initialize(Evolution evolution);

	/**
	 * Called when an Evolution begins a new generation.
	 * @param evolution
	 * @param gen 
	 */
	public abstract void nextGenerationStart(Evolution evolution, int gen);

	/**
	 * Called when an Evolution finishes working on a generation.
	 * @param evolution
	 * @param result
	 * @param gen 
	 */
	public abstract void nextGenerationEnd(Evolution evolution, Generation result, int gen);
	
	/**
	 * Called when an individual's fitness is evaluated.
	 * @param e
	 * @param g
	 * @param i
	 * @param i2 
	 */
	public abstract void nextIndividualEnd(Evolution e, Generation g, Individual i, int i2);
	
	public abstract Evolution newEvolution();

	/**
	 * Called by the main program when the evolution has ended.
	 * 
	 * @param evolution
	 */
	public abstract void evolutionEnd(Evolution evolution);
	
	/**
	 * @return the number of individuals in each generation.
	 */
	public abstract int getPopulationSize();
	
	/**
	 * Called by the interface to adjust the fitness of an individual in a given generation.
	 * 
	 * @param genIndex index of the generation of the individual in question.
	 * @param indIndex index of the individual in the given generation to update.
	 * @param fitness The incremental fitness
	 */
	public abstract void adjustFitness(int genIndex, int indIndex, int fitness);
	
	/**
	 * Return the phenotype for a specific individual.
	 */
	public abstract Object getPhenotype(int genIndex, int indIndex);
}

package com.mothra.imogene;

import java.util.*;
// import java.io.*;

import com.mothra.imogene.geneclass.*;
import com.mothra.imogene.reproducer.*;

/**
 * Represents a complete evolution with multiple generations.
 * 
 * @author Harley Davis
 *
 */
public class Evolution {
	private int _currentGeneration = 0;
	private int _maxGenerations = 0;
	private ArrayList<Generation> _generations = null;
	private GenotypeDescriptor _genotypeDescriptor = null;
	private FitnessEvaluator _fitnessEvaluator = null;
	private int _populationSize = 0;
	private EvolutionController _controller = null;
	private Individual _bestGuyEver = null;
	private GenePool _genePool;
	private Pool<Reproducer> _reproducerPool;
	private int _geneDepth = 3;
	// private static String[] _defaultHeaders = { "x", "y" };
	
	/**
	 * @return the genePool
	 */
	public GenePool getGenePool() {
		return _genePool;
	}

	/**
	 * @param genePool the genePool to set
	 */
	public void setGenePool(GenePool genePool) {
		_genePool = genePool;
	}
	
	/**
	 * Add a new reproducer object with the given weight.
	 * @param r
	 * @param weight
	 */
	public void addReproducer(Reproducer r, int weight) {
		_reproducerPool.add(r, weight);
	}
	
	/**
	 * 
	 * @return a random Reproducer, weighted.
	 */
	public Reproducer selectReproducer() {
		return _reproducerPool.select();
	}
	
	public Generation getGeneration(int i) { return _generations.get(i); }
	
	public void initialize() {
        _controller.initialize(this);
    }
	
	public void addGeneClass(String gcName, GeneClass gc, int weight) {	
		if (gc == null) {
			System.out.println("*** TestEvolution.addGeneClass:  No such gene class: " + gcName);
		} else {
			GeneClass.registerGeneClass(gcName, gc);
			_genePool.add(gc, weight);
		}
	}
	
	public GeneClass selectGeneClass(boolean terminal) {
		if (terminal) {
			if (_genePool.sizeTerminals() == 0) {
				System.out.println("*** GeneClass.selectGeneClass - no terminals!!");
			} else if (_genePool.size() == 0) {
				System.out.println("*** GeneClass.selectGeneClass - no gene classes!!");
			}
		}
		return _genePool.select(terminal);
	}
	
	public Generation nextGeneration() {
        _controller.nextGenerationStart(this, _currentGeneration+1);
        Generation prev = null;
        if (_currentGeneration > 0) {
            prev = _generations.get(_currentGeneration-1);
        }
        Generation newGen = new Generation(this, _populationSize, _currentGeneration++);
        _generations.add(newGen);
        newGen.initialize(prev);
        newGen.evaluateFitnesses();
        Individual best = newGen.getBestIndividual();
        if (_bestGuyEver == null) {
            _bestGuyEver = best;
        } else if (best.getFitness() > _bestGuyEver.getFitness()) {
            _bestGuyEver = best;
        }
        _controller.nextGenerationEnd(this, newGen, _currentGeneration-1);
        return newGen;
    }

    public void evolve() {
        initialize();
        while (_currentGeneration < _maxGenerations) {
            nextGeneration();
        }
        _controller.evolutionEnd(this);
    }
	
	public Evolution(GenotypeDescriptor gd,
					 int popSize,
					 int maxGen,
					 EvolutionController eg,
					 FitnessEvaluator fe) {
		_genotypeDescriptor = gd;
		_populationSize = popSize;
		_maxGenerations = maxGen;
		_generations = new ArrayList<Generation>(maxGen);
		_controller = eg;
		_fitnessEvaluator = fe;
		_genePool = new GenePool();
		_reproducerPool = new Pool<Reproducer>();
	}

	/**
	 * @param _currentGeneration the _currentGeneration to set
	 */
	public void setCurrentGeneration(int _currentGeneration) {
		this._currentGeneration = _currentGeneration;
	}

	/**
	 * @return the _currentGeneration
	 */
	public int getCurrentGeneration() {
		return _currentGeneration;
	}
	/**
	 * @param maxGenerations the maxGenerations to set
	 */
	public void setMaxGenerations(int maxGenerations) {
		_maxGenerations = maxGenerations;
	}
	/**
	 * @return the maxGenerations
	 */
	public int getMaxGenerations() {
		return _maxGenerations;
	}


	/**
	 * @param genotypeDescriptor the genotypeDescriptor to set
	 */
	public void setGenotypeDescriptor(GenotypeDescriptor genotypeDescriptor) {
		_genotypeDescriptor = genotypeDescriptor;
	}


	/**
	 * @return the genotypeDescriptor
	 */
	public GenotypeDescriptor getGenotypeDescriptor() {
		return _genotypeDescriptor;
	}


	/**
	 * @param fitnessEvaluator the fitnessEvaluator to set
	 */
	public void setFitnessEvaluator(FitnessEvaluator fitnessEvaluator) {
		_fitnessEvaluator = fitnessEvaluator;
	}


	/**
	 * @return the fitnessEvaluator
	 */
	public FitnessEvaluator getFitnessEvaluator() {
		return _fitnessEvaluator;
	}


	/**
	 * @param populationSize the populationSize to set
	 */
	public void setPopulationSize(int populationSize) {
		_populationSize = populationSize;
	}


	/**
	 * @return the populationSize
	 */
	public int getPopulationSize() {
		return _populationSize;
	}
	
	/**
	 * Return the Individual #indIndex at generation #genIndex.
	 * @param genIndex
	 * @param indIndex
	 * @return the Individual #indIndex at generation #genIndex
	 */
	public Individual getIndividual(int genIndex, int indIndex) {
		Individual result = null;
		Generation gen = getGeneration(genIndex);
		if (gen != null) {
			result = gen.getIndividual(indIndex);
		}
		return result;
	}


	/**
	 * @param evolutionController the evolutionController to set
	 */
	public void setEvolutionController(EvolutionController evolutionController) {
		_controller = evolutionController;
	}


	/**
	 * @return the evolutionController
	 */
	public EvolutionController getEvolutionController() {
		return _controller;
	}


	/**
	 * @param bestGuyEver the bestGuyEver to set
	 */
	public void setBestGuyEver(Individual bestGuyEver) {
		_bestGuyEver = bestGuyEver;
	}


	/**
	 * @return the bestGuyEver
	 */
	public Individual getBestGuyEver() {
		return _bestGuyEver;
	}

	/**
	 * @param controller the controller to set
	 */
	public void setController(EvolutionController controller) {
		_controller = controller;
	}

	/**
	 * @return the controller
	 */
	public EvolutionController getController() {
		return _controller;
	}

	/**
	 * @param geneDepth Maximum depth of the randomly generated genotypes.
	 */
	public void setGeneDepth(int geneDepth) {
		_geneDepth = geneDepth;
	}

	/**
	 * @return the geneDepth
	 */
	public int getGeneDepth() {
		return _geneDepth;
	}
	
	/**
	 * // CSV writing & reading section...

        /// <summary>
        /// Default headers for writing the evolution.
        /// Gen = Generation #
        /// Ind = Individual #
        /// Fitness = Fitness
        /// Par1 = Parent1 # (in n-1 generation)
        /// Par2 = Parent2 # (in n-1 generation)
        /// Par3 = Parent3 # (in n-1 generation)
        /// TODO:  Modulate # of parents based on actuals.
        /// TODO:  Allow for parents in n-x generations where x > 1 (e.g., best ever genesis)
        /// </summary>
        string[] _defaultHeaders = { "Gen", "Ind", "Fitness", "Par1", "Par2", "Par3" };

        /// <summary>
        /// Save the current Evolution data as a CSV file.
        /// Doesn't save the context (genotype descriptors, etc.).
        /// The genotype descriptor determines how to read & write the data.
        /// </summary>
        /// <param name="fileName">The file in which to save the evolution data.</param>
         * 
        public void saveAsCSV(String fileName) {
            PrintWriter sw = new PrintWriter(fileName);
            String[] genHeaders = _genotypeDescriptor.getHeaders();
            Util.writeCSVElements(sw, _defaultHeaders);
            sw.println(", ");
            Util.writeCSVElements(sw, genHeaders);
            sw.println();

            for (Generation gen : _generations) {
                int gindex = gen.getIndex();
                for (Individual ind : gen) {
                    int iindex = ind.getIndex();
                    Util.writeCSVString(sw, gindex, true);              // Gen
                    Util.writeCSVString(sw, iindex, true);              // Ind
                    Util.writeCSVString(sw, ind.getFitness(), true);         // Fitness
                    int nParents = ind.getParents() == null ? 0 : ind.getParents().GetLength(0);
                    for (int i = 0; i < 3; i++) {                       // Parent[1..3]
                        if (i >= nParents) {
                            Util.writeCSVString(sw, -1, true);          // -1 = no parent at this index.
                        } else {
                            Util.writeCSVString(sw, ind.parents[i].index, true);
                        }
                    }
                    ind.getGenotypeDescriptor().writeCSV(sw, ind);
                    sw.println();

                }
            }
            sw.close();
        }
        */

}

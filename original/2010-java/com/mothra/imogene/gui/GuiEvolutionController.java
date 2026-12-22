/**
 * 
 */
package com.mothra.imogene.gui;

import java.awt.Composite;
import java.awt.image.*;
import java.util.HashMap;

import javax.vecmath.Quat4d;

import com.jhlabs.composite.*;
import com.jhlabs.image.*;
import com.mothra.imogene.*;
import com.mothra.imogene.geneclass.*;
import com.mothra.imogene.reproducer.*;

/**
 * @author Harley Davis
 * 
 */
public class GuiEvolutionController extends EvolutionController {

	static public final int MODE_QUAT = 1;
	static public final int MODE_ARGB = 2;
	static public final int MODE_FILTER = 3;

	ImoApp _app;
	Evolution _evolution;
	int _mode = MODE_FILTER;
	boolean _initialized = false;
	int _popSize = 9;

	private static SoftHashMap<int[], BufferedImage> _phenotypeMap = new SoftHashMap<int[], BufferedImage>();

	/**
	 * @param application
	 */
	public GuiEvolutionController(ImoApp application) {
		_app = application;
		_popSize = application.getDefaultPopSize();
	}

	private void addFilter(Evolution evolution, BufferedImageOp op, String name, String des) {
		evolution.addGeneClass(name, new BufImgOp1Class(name, des, op), 1);
	}

	private void addCombiner(Evolution evolution, BufferedImageOp op, String name, String des) {
		evolution.addGeneClass(name, new BufImgOp2Class(name, des, op), 3);
	}

	private void addComposite(Evolution evolution, Composite comp, String name, String des) {
		BufferedImageOp op = new CompositeFilter(comp);
		BufImgOp2Class gc = new BufImgOp2Class(name, des, op);
		evolution.addGeneClass(name, gc, 2);
	}

	private void addTexture(Evolution evolution, BufferedImageOp op, String name, String des) {
		evolution.addGeneClass(name, new TextureClass(name, des, op), 1);
	}

	/*
	 * (non-Javadoc)
	 * 
	 * @see
	 * com.mothra.imogene.EvolutionController#initialize(com.mothra.imogene.
	 * Evolution)
	 */
	@Override
	public void initialize(Evolution evolution) {
		_app.setStatus("TestEvolutionController.initialize: " + evolution);
		evolution.addGeneClass("ImageFile", new ImageFileClass(), 3);
		addTexture(evolution, new BrushedMetalFilter(), "BrushedMetal", "Brushed metal texture");
		Colormap cm = Gradient.randomGradient();
		GradientFilter gf = new GradientFilter();
		gf.setColormap(cm);
		addTexture(evolution, gf, "Gradient", "Gradient texture");

		FBMFilter fbmf = new FBMFilter();
		fbmf.setColormap(Gradient.randomGradient());
		addTexture(evolution, fbmf, "Brownian", "Fractal Brownian motion texture");

		addTexture(evolution, new CausticsFilter(), "Caustics", "Watery effect");
		addTexture(evolution, new PlasmaFilter(), "Plasma", "Plasma clouds");
		addFilter(evolution, new BoxBlurFilter(3, 3, 2), "BoxBlur332", "Box blur");

		ChromeFilter cf = new ChromeFilter();
		cf.setAmount(Util.rndPercent());
		cf.setExposure(Util.rndPercent());
		addFilter(evolution, cf, "Chrome", "Add chrome effect");

		addFilter(evolution, new SphereFilter(), "Sphere", "Like fishbowl lens");
		// FIXME Circle is way too small.
		// addFilter(evolution, new CircleFilter(), "Circle",
		// "Wrap image around in semicircle");
		addFilter(evolution, new MarbleFilter(), "Marble", "Marbling of image");
		addFilter(evolution, new PolarFilter(), "Polar", "convert to polar co-ordinates");
		addFilter(evolution, new PolarFilter(PolarFilter.INVERT_IN_CIRCLE), "Polarinvert",
				"Invert in circle");
		// addFilter(evolution, new PolarFilter(PolarFilter.POLAR_TO_RECT),
		// "Polar2Rect", "Polar to rect coordinates");

		PointillizeFilter pf = new PointillizeFilter();
		pf.setScale(4.0f);
		addFilter(evolution, pf, "Pointillize", "Just like the impressionists, pointillated");
		addFilter(evolution, new SharpenFilter(), "Sharpen", "Sharpen up the image");
		addFilter(evolution, new LookupFilter(Gradient.randomGradient()), "Recolor",
				"Recolors based on random colormap");
		addFilter(evolution, new EdgeFilter(), "Edge", "Edge detection");
		addFilter(evolution, new BumpFilter(), "Bump", "Bump effect at edges");
		addFilter(evolution, new RaysFilter(), "Rays", "Add rays");
		addFilter(evolution, new FourColorFilter(), "4color", "4 color filter from corners");
		addFilter(evolution, new SwimFilter(), "Swim", "Underwater effect");
		addFilter(evolution, new BlockFilter(), "Block", "Block pixellation");
		// FIXME Mysterious array out of bounds error in RippleFilter.
		// addFilter(evolution, new RippleFilter(), "Ripple", "Ripple effect");
		addCombiner(evolution, new DisplaceFilter(), "Glass", "Glass image using displacement");
		evolution.addGeneClass("Average", new InterpolateClass(InterpolateClass.MODE_AVERAGE), 2);
		evolution.addGeneClass("Min", new InterpolateClass(InterpolateClass.MODE_MIN), 1);
		evolution.addGeneClass("Max", new InterpolateClass(InterpolateClass.MODE_MAX), 1);
		evolution.addGeneClass("Random", new InterpolateClass(InterpolateClass.MODE_RANDOM), 2);
		addComposite(evolution, new AverageComposite(Util.rndPercent()), "AvgComp",
				"Average composite");
		addComposite(evolution, new BurnComposite(Util.rndPercent()), "BurnComp", "Burn Composite");
		addComposite(evolution, new OverlayComposite(Util.rndPercent()), "OverlayComp",
				"OverlayComposite");
		// addCombiner(evolution, new InterpolateFilter(), "Interpolate",
		// "Interpolate two images");
		// evolution.addGeneClass("Multiply", new MultiplyClass(), 1);
		// evolution.addGeneClass("Filter", new FilterClass(), 1);
		// evolution.addGeneClass("Normalize", new NormalizeClass(), 1);
		// evolution.addGeneClass("Sin", new SinClass(), 2);
		// evolution.addGeneClass("Interpolate", new InterpolateClass(), 2);

		evolution.addReproducer(new Choose1(), 1);
		evolution.addReproducer(new Parthenogenesis(), 1);
		evolution.addReproducer(new Choose2(), 3);
	}

	/*
	 * (non-Javadoc)
	 * 
	 * @see
	 * com.mothra.imogene.EvolutionController#nextGenerationStart(com.mothra
	 * .imogene.Evolution)
	 */
	@Override
	public void nextGenerationStart(Evolution evolution, int gen) {
		System.out.println("**** New Generation " + gen + ": " + evolution);
		_app.startWaitPanel();
	}

	/*
	 * (non-Javadoc)
	 * 
	 * @see
	 * com.mothra.imogene.EvolutionController#nextGenerationEnd(com.mothra.imogene
	 * .Evolution, com.mothra.imogene.Generation)
	 */
	@Override
	public void nextGenerationEnd(Evolution evolution, Generation result, int gen) {
		_app.getJFrame().setTitle("Imogene: Generation #" + gen);
		_app.setGenIndex(gen);
		_app.updateImageViewers();
		Util.memoryReport();
	}

	/*
	 * (non-Javadoc)
	 * 
	 * @see
	 * com.mothra.imogene.EvolutionController#nextIndividualEnd(com.mothra.imogene
	 * .Evolution, com.mothra.imogene.Generation, com.mothra.imogene.Individual)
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

	/**
	 * 
	 */
	public Evolution newEvolution() {
		GenotypeDescriptor tgd = new TestGenotypeDescriptor();
		FitnessEvaluator tfe = new GuiFitnessEvaluator();
		// TODO: Adjust generation size from GUI.
		_app.startWaitPanel();
		_evolution = new Evolution(tgd, _popSize, 1000, this, tfe);
		_evolution.initialize();
		return _evolution;
	}

	/*
	 * (non-Javadoc)
	 * 
	 * @see com.mothra.imogene.EvolutionController#getPopulationSize()
	 */
	@Override
	public int getPopulationSize() {
		if (_evolution == null) {
			return _popSize;
		} else {
			return _evolution.getPopulationSize();
		}
	}

	/*
	 * (non-Javadoc)
	 * 
	 * @see com.mothra.imogene.EvolutionController#adjustFitness(int, int, int)
	 */
	@Override
	public void adjustFitness(int genIndex, int indIndex, int fitness) {
		Generation g = _evolution.getGeneration(genIndex);
		Individual i = g.getIndividual(indIndex);
		int prevFitness = i.getFitness();
		i.setFitness(fitness + prevFitness);
	}

	/**
	 * Called when user clicks on Next Generation.
	 */
	public void nextGeneration() {
		_app.startWaitPanel();
		_evolution.nextGeneration();
	}

	/*
	 * (non-Javadoc)
	 * 
	 * @see com.mothra.imogene.EvolutionController#getPhenotype(int, int)
	 */
	@Override
	public Object getPhenotype(int genIndex, int indIndex) {
		ImageViewer iv = _app.getImageViewer(indIndex);
		int width = iv.getWidth();
		int height = iv.getHeight();
		return getPhenotype(genIndex, indIndex, width, height);
	}

	public Object getPhenotype(int genIndex, int indIndex, int width, int height) {
		int[] key = new int[] { genIndex, indIndex, width, height };
		BufferedImage result = _phenotypeMap.get(key);
		if (result == null) {
			Individual ind = _evolution.getIndividual(genIndex, indIndex);
			Genotype gene = ind.getGenome();
			Gene root = gene.getRoot();
			root.initialize();
			System.out.println("Computing phenotype for: " + ind);
			result = new BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB);
			WritableRaster raster = result.getRaster();
			if (_mode == MODE_FILTER) {
				root.evalImage(result, width, height);
			} else if (_mode == MODE_QUAT) {
				final double dwidth = (double) width;
				final double dheight = (double) height;
				int[] color = new int[4];
				Quat4d quat = new Quat4d();
				for (int x = 0; x < width; x++) {
					final double dx = (double) x;
					for (int y = 0; y < height; y++) {
						final double dy = (double) y;
						root.evalQuat(quat, dx, dy, dwidth, dheight);
						color[0] = Util.iscale(quat.x);
						color[1] = Util.iscale(quat.y);
						color[2] = Util.iscale(quat.z);
						color[3] = Util.iscale(quat.w); // Note: Alpha is w in
						// quaternions, but last
						// element in color.
						raster.setPixel(x, y, color);
					}
				}
			} else if (_mode == MODE_ARGB) {
				// TODO: Put this back in the loop if we ever want to
				// parallelize the computation...
				int[] color = new int[4];
				for (int x = 0; x < width; x++) {
					for (int y = 0; y < height; y++) {
						// int[] color = new int[4];
						// color[0] = Util.rnd(0, 0xff);
						// color[1] = Util.rnd(0, 0xff);
						// color[2] = Util.rnd(0, 0xff);
						// color[3] = 0xff;
						root.evalARGB(color, x, y, width, height);
						// color[2] = color[2] << 16;
						// color[1] = color[1] << 8;
						// color[2] = 0;
						// color[3] = 0xff; // Alpha - 255 is fully opaque
						raster.setPixel(x, y, color);
					}
				}
			}
			root.finalize();
			_phenotypeMap.put(key, result);
		}
		return result;
	}

	/**
	 * @param genIndex
	 * @param i
	 * @return
	 */
	public String getIndividualToolTip(int genIndex, int indIndex) {
		Individual ind = getIndividual(genIndex, indIndex);
		return "Formula: " + ind.getFormula() + " Fitness: " + ind.getFitness();
	}

	/**
	 * @param genIndex
	 * @param indIndex
	 * @return
	 */
	public Individual getIndividual(int genIndex, int indIndex) {
		return _evolution.getIndividual(genIndex, indIndex);
	}

	/**
	 * @param index
	 * @return
	 */
	public int getFitness(int genIndex, int index) {
		return getIndividual(genIndex, index).getFitness();
	}

	/**
	 * @param genIndex
	 * @param index
	 * @return A map of filenames to buffered images, one entry per file.
	 */
	public HashMap<String, BufferedImage> getImages(int genIndex, int index) {
		Individual ind = getIndividual(genIndex, index);
		HashMap<String, BufferedImage> result = new HashMap<String, BufferedImage>();
		Gene g = ind.getGenome().getRoot();
		getImagesInternal(g, result);
		return result;
	}

	private void getImagesInternal(Gene g, HashMap<String, BufferedImage> result) {
		if (g instanceof ImageFile) {
			ImageFile ig = (ImageFile)g;
			String path = ig.getFile().getPath();
			if (!result.containsKey(path)) {
				result.put(path, ig.getImage());
			}
		} else {
			for (Gene arg : g.getArgs()) {
				getImagesInternal(arg, result);
			}
		}
	}

}

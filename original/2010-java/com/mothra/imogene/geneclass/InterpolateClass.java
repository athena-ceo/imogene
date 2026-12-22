/**
 * 
 */
package com.mothra.imogene.geneclass;

/**
 * @author Harley Davis
 *
 */
public class InterpolateClass extends GeneClass {
	
	public static final int MODE_AVERAGE = 0;
	public static final int MODE_MAX = 1;
	public static final int MODE_MIN = 2;
	public static final int MODE_RANDOM = 3;
	
	private static final String[] NAMES = { "avg", "max", "min", "rnd" };
	private static final String[] DESCRIPTIONS = { 
		"average two images at each layer", 
		"max of two images at each layer",
		"min of two images at each layer",
		"random selection between two pixels (pixel level)"
	};
	
	private int _mode = MODE_AVERAGE;
	
	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#makeGene()
	 */
	@Override
	public Gene makeGene() {
		return new Interpolate(this, _mode);
	}
	
	public InterpolateClass() {
		super(2, 2, NAMES[MODE_AVERAGE], DESCRIPTIONS[MODE_AVERAGE]);
	}
	
	public InterpolateClass(int mode) {
		super(2, 2, NAMES[mode], DESCRIPTIONS[mode]);
		setMode(mode);
	}
	
	public int getMode() {
		return _mode;
	}
	
	public void setMode(int mode) {
		_mode = mode;
		setName(NAMES[mode]);
		setDescription(DESCRIPTIONS[mode]);
	}
	
}

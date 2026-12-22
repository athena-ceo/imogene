/**
 * 
 */
package com.mothra.imogene.geneclass;

import java.awt.image.BufferedImage;

import javax.vecmath.Quat4d;

import com.mothra.imogene.Util;


/**
 * @author Harley Davis
 *
 */
public abstract class Gene {
	
	int _nArgs;
	Gene[] _args;
	GeneClass _geneClass;
	boolean _quatMode = true;
	
	public int getNArgs() { return _nArgs; }
	
	public Gene[] getArgs() { return _args; }
	
	public Gene getArg(int i) { return _args[i]; }
	
	public String toString() {
		String res = "";
		if (_geneClass == null) {
			res = "#<no gene class!! " + super.toString() + ">";
		} else {
			if (_nArgs >= 1) {
				res = "(";
				res += _geneClass.getName();
				for (int i = 0; i < _nArgs; i++) {
					Gene arg = _args[i];
					res += " ";
					if (arg == null) {
						res += "**null arg**";
					} else {
						res += arg.toString();
					}
				}
				res += ")";
			} else {
				res = _geneClass.getName();
			}
		}
		return res;
	}
	
	public Gene(int nArgs, GeneClass geneClass) {
		_nArgs = nArgs;
		_geneClass = geneClass;
		_args = new Gene[nArgs];
	}
	
	public int eval(int x, int y) {
		return _geneClass.eval(this, x, y);
	}
	
	public void evalARGB(int[] argb, int x, int y, int width, int height) {
		_geneClass.evalARGB(this, argb, x, y, width, height);
	}
	
	/**
	 * @param quat
	 * @param x
	 * @param y
	 * @param width
	 * @param height
	 */
	public void evalQuat(Quat4d quat, double x, double y, double width,
			double height) {
		_geneClass.evalQuat(this, quat, x, y, width, height);
	}
	
	/**
	 * @param image
	 * @param width
	 * @param height
	 */
	public void evalImage(BufferedImage image, int width, int height) {
		_geneClass.evalImage(this, image, width, height);
	}
	
	public GeneClass getGeneClass() { return _geneClass; }

	/**
	 * @param i
	 * @param arg
	 */
	public void setArg(int i, Gene arg) {
		_args[i] = arg;
	}

	/**
	 * @return a copy of this gene.
	 */
	public Gene copy() {
		return _geneClass.copyGene(this);
	}

	/**
	 * Snips insert into this at some point in the hierarchy, randomly (so it might not happen).
	 * % chance of snip at any point is provided as argument (1 - 100).
	 * @param insert the gene to insert
	 * @param odds the probability of the snip occurring at any point (1 - 100).
	 * @return true if snipped in, false otherwise.
	 */
	public boolean snipIn(Gene insert, int odds) {
		assert odds > 0;
		assert odds <= 100;
		boolean result = false;
		for (int i = 0; i < _nArgs; i++) {
			if (Util.rnd(0, 100) < odds) {
				_args[i] = insert;
				result = true;
			}
		}
		if (!result) {
			for (int i = 0; i < _nArgs; i++) {
				result = _args[i].snipIn(insert, odds);
				if (result) break;
			}
		}
		return result;
	}

	/**
	 * Return a subset of the gene to snip in.
	 * @param odds odds of the snip happening at any one point (1 - 100)
	 * @return a Gene to snip in.
	 */
	public Gene snip(int odds) {
		assert odds > 0;
		assert odds <= 100;
		
		Gene result = null;
		// Should we use this very gene?
		int r = Util.rnd(0, 100);
		if (r < odds) {
			result = this;
		} else {
			// Should we use one of the args?
			for (int i = 0; i < _nArgs; i++) {
				r = Util.rnd(0, 100);
				if (r < odds) {
					result = _args[i];
					break;
				}
			}
			if (result == null) {
				// Finally try snipping in each of the args, first one to get a hit wins!
				for (int i = 0; i < _nArgs; i++) {
					result = _args[i].snip(odds);
					if (result != null) break;
				}
			}
		}
		return result;
	}
	
	/**
	 * Initialize Gene before evaluation - acquire resources.
	 */
	public void initialize() {
		for (Gene arg : _args) {
			arg.initialize();
		}
	}
	
	/**
	 * Finalize the gene after evaluation - free up resources.
	 */
	public void finalize() {
		for (Gene arg : _args) {
			arg.finalize();
		}
	}
	
	public String getDescription() {
		return _geneClass.getDescription();
	}
	
	public String getName() {
		return _geneClass.getName();
	}

}
